"""Tác tử Defense (docs/upgrade/04 B5): dùng lại / cập nhật / tạo luật → biên dịch → kiểm thử → đề xuất 1 phương án sửa.

Gọi thẳng route function của fraudops với principal "agent". KHÔNG gọi edit_draft, KHÔNG gọi approve:
phương án sửa chỉ được áp khi chuyên viên duyệt với apply_fix (nhật ký ghi đúng người).
"""

from __future__ import annotations

from sqlmodel import Session

from app import config
from app.agents.investigation import novelty
from app.agents.state import BudgetExhausted, CaseState, Tracer, agent_principal
from app.routers import fraudops
from app.routers.errors import ApiError
from app.schemas.case import DefenseProposal
from app.schemas.rule import CompileRequest

UNAVAILABLE_VI = "AI quá tải, chuyên viên có thể biên dịch tay ở màn Luật."


async def defend(state: CaseState, s: Session, tr: Tracer) -> CaseState:
    nov, best_rule = novelty(s, state.tactic_family, state.related)

    async with tr.step("DEFENSE", "plan", "DECISION") as o:
        if state.classification != "SUSPECTED_FRAUD":
            state.proposal = DefenseProposal(action="NONE", reason_vi=(
                "Có vẻ hợp lệ, không đề xuất luật." if state.classification == "LIKELY_LEGIT"
                else "Chưa đủ chứng cứ để đề xuất luật; chuyên viên xem và quyết định."))
            o.summary_vi = "Không đề xuất luật: " + state.proposal.reason_vi
            return state
        if nov == "KNOWN" and best_rule is not None:
            state.proposal = DefenseProposal(action="REUSE", rule_id=best_rule.id, based_on_rule_id=best_rule.id,
                                             reason_vi=f"Luật {best_rule.id} đang chạy đã phủ thủ đoạn này; không biên dịch thêm.")
            o.summary_vi = f"Dùng lại luật {best_rule.id} đang chạy."
            return state
        action = "UPDATE" if nov == "EVOLUTION" and best_rule is not None else "NEW_RULE"
        o.summary_vi = (f"Biên dịch luật mới dựa trên luật {best_rule.id} (không sửa luật cũ)."
                        if action == "UPDATE" else "Biên dịch luật mới từ báo cáo.")

    if state.llm_calls >= config.AGENT_MAX_LLM_CALLS:
        raise BudgetExhausted("hết lượt gọi AI")
    p = agent_principal(state.workspace_id)
    async with tr.step("DEFENSE", "compile_rule", "LLM") as o:
        try:
            state.llm_calls += 1
            view = await fraudops.compile_rule_route(CompileRequest(incident_id=state.incident_id), p=p, s=s)
        except ApiError as e:
            if e.code != "COMPILE_UNAVAILABLE":
                raise
            o.status, o.summary_vi = "FAILED", "AI quá tải và chưa có kết quả đã lưu cho thủ đoạn này."
            state.proposal = DefenseProposal(action="NONE", reason_vi=UNAVAILABLE_VI)
            return state
        src = "kết quả AI đã lưu (dự phòng)" if view.source == "CACHED_FALLBACK" else "AI"
        o.summary_vi = (f"Biên dịch luật {view.rule_id} bằng {src}: "
                        + ("bản nháp chưa qua validator." if view.stage == "DRAFT_INVALID" else "chỉ ghi log, chưa chạy."))
    proposal = DefenseProposal(action=action, rule_id=view.rule_id,
                               based_on_rule_id=best_rule.id if action == "UPDATE" else None, reason_vi="")
    state.proposal = proposal
    if view.stage == "DRAFT_INVALID":
        proposal.reason_vi = "Bản nháp chưa qua validator, cần chuyên viên sửa."
        return state

    async with tr.step("DEFENSE", "regression_test", "TOOL") as o:
        reg = await fraudops.regression_test(view.rule_id, p=p, s=s)
        proposal.regression_before = reg
        o.summary_vi = (f"Kiểm thử: khớp nhầm {reg.benign_flagged}/{reg.benign_checked} giao dịch sạch, "
                        f"bắt {reg.variants_triggered}/{reg.variants_checked} biến thể.")
    if reg.benign_flagged == 0:
        proposal.reason_vi = (f"Luật đã kiểm thử: không khớp nhầm giao dịch sạch, bắt {reg.variants_triggered}/"
                              f"{reg.variants_checked} biến thể. Chờ chuyên viên duyệt.")
        return state

    async with tr.step("DEFENSE", "fix_suggestions", "TOOL") as o:
        fixes = await fraudops.fix_suggestions(view.rule_id, p=p, s=s)
        pick = next((f for f in fixes.suggestions if f.recommended), fixes.suggestions[0] if fixes.suggestions else None)
        if pick is None:
            o.status, o.summary_vi = "SKIPPED", "Không tìm được phương án sửa tự động."
            proposal.reason_vi = (f"Luật còn khớp nhầm {reg.benign_flagged}/{reg.benign_checked}; "
                                  "chuyên viên cần sửa câu mẫu ở màn Luật.")
            return state
        proposal.fix_applied = pick
        proposal.regression = pick.regression
        r2 = pick.regression
        o.summary_vi = (f"Đề xuất 1 phương án sửa (chưa áp): {pick.title_vi}; thử trên bản sao còn khớp nhầm "
                        f"{r2.benign_flagged}/{r2.benign_checked}, bắt {r2.variants_triggered}/{r2.variants_checked} biến thể.")
        proposal.reason_vi = (f"Luật vừa biên dịch khớp nhầm {reg.benign_flagged}/{reg.benign_checked}. "
                              f"Đề xuất \"{pick.title_vi}\"; chuyên viên duyệt kèm áp phương án thì luật được sửa, "
                              "kiểm thử lại rồi mới duyệt.")
    return state
