"""Tác tử Risk Assessment (docs/upgrade/02 §4, P1): trước khi chuyển. KHÔNG tạo giao dịch, KHÔNG đổi quyết định gateway.

Thứ tự: luật đã duyệt (layer1 dry-run, không AI) → vụ tương tự (embedding, không AI) → AI phân tích (1 lần, chỉ khi có
ngữ cảnh). Không có ngữ cảnh và không khớp gì thì trả UNCERTAIN: không khớp không có nghĩa là an toàn.
"""

from __future__ import annotations

from sqlmodel import Session, select

from app import config
from app.agents.investigation import CLASS_VI, classify, family_key, query_text
from app.agents.retrieval import LIVE_STAGES, retrieve_related
from app.agents.state import Tracer
from app.ai.interfaces import analyze_incident, layer1_match
from app.core import containment
from app.core.gateway import anchors_for, rule_of
from app.core.preprocess import mask_pii, norm_match
from app.core.semantic import get_matcher
from app.models import Account, AgentRun, CaseRecord, Incident, RelayRuleRow, Wallet, new_id, utcnow
from app.routers.deps import Principal
from app.schemas.case import RiskAssessRequest, RiskAssessResponse
from app.schemas.gateway import DerivedTx
from app.schemas.incident import IncidentAnalysis

NO_SIGNAL_VI = "Chưa đủ thông tin để kết luận là an toàn. Nếu có người hướng dẫn bạn chuyển khoản này, hãy dừng lại kiểm tra."


def _derived(s: Session, workspace_id: str, req: RiskAssessRequest) -> DerivedTx:
    wallet = s.get(Wallet, (workspace_id, req.wallet_id))
    acc = s.get(Account, (workspace_id, req.to_account_id))
    known = bool(wallet and req.to_account_id in (wallet.known_contacts or []))
    return DerivedTx(
        wallet_id=req.wallet_id, to_account_id=req.to_account_id, amount_vnd=req.amount_vnd,
        transfer_note=req.transfer_note, note_norm=norm_match(req.transfer_note),
        recipient_is_new=not known, recipient_account_age_days=acc.age_days if acc else 0, tx_count_10m=0,
        is_verified_biller=bool(acc and acc.is_verified_biller), is_known_contact=known,
        account_compromise_flag=bool(wallet and wallet.compromise_locked))


async def assess(s: Session, p: Principal, req: RiskAssessRequest) -> RiskAssessResponse:
    tr = Tracer(s, None)                       # bước chỉ ghi vào AgentRun khi mở hồ sơ
    tx = _derived(s, p.workspace_id, req)
    note_masked = mask_pii(req.transfer_note).text
    ctx_masked = mask_pii(req.context_text).text if req.context_text else ""

    # 1) luật đã duyệt (dry-run layer1, không ghi DB)
    matched: RelayRuleRow | None = None
    async with tr.step("RISK", "known_rule", "TOOL") as o:
        if tx.is_verified_biller:
            o.status, o.summary_vi = "SKIPPED", "Người nhận là đơn vị thu hộ đã xác minh; luật tiếp sức không áp."
        else:
            rows = [r for r in s.exec(select(RelayRuleRow).where(RelayRuleRow.workspace_id == p.workspace_id,
                                                                  RelayRuleRow.stage.in_(LIVE_STAGES))).all() if r.rule_json]
            s.commit()
            note_vec = await get_matcher().note_vector(tx.note_norm) if rows and len(tx.note_norm) >= 4 else None
            best = None
            for r in rows:
                score = layer1_match(rule_of(r), tx, await anchors_for(rule_of(r)), note_vec=note_vec)
                if score is not None and (best is None or score > best[1]):
                    best = (r, score)
            matched = best[0] if best else None
            o.summary_vi = (f"Khớp luật đã duyệt {matched.id} (không gọi AI)." if matched
                            else f"Không khớp luật nào trong {len(rows)} luật đang chạy.")
    if matched is not None:
        return RiskAssessResponse(
            path="KNOWN_RULE", classification="SUSPECTED_FRAUD", matched_rule_id=matched.id, steps=tr.steps,
            explanation_vi=f"Khoản chuyển khớp luật {matched.id} đã được chuyên viên duyệt ({matched.tactic_family}).",
            case_id=_open_case(s, p, req, note_masked, "SUSPECTED_FRAUD", "KNOWN_RULE",
                               f"Khớp luật đã duyệt {matched.id}.", [], tr, 0))
    if (tx.is_verified_biller or tx.is_known_contact) and not req.context_text and not req.image_base64:
        why = "đơn vị thu hộ đã xác minh" if tx.is_verified_biller else "người nhận quen trong danh bạ"
        return RiskAssessResponse(path="NO_SIGNAL", classification="LIKELY_LEGIT", steps=tr.steps,
                                  explanation_vi=f"Có vẻ hợp lệ: người nhận là {why}, không khớp luật lừa đảo nào.")

    # 2) vụ tương tự (embedding/trigram, không AI)
    query = " ".join(x for x in (note_masked, ctx_masked) if x).strip()
    related = []
    async with tr.step("RISK", "similar_case", "TOOL") as o:
        if len(norm_match(query)) >= 4:
            related = await retrieve_related(s, p.workspace_id, query, None)
            s.commit()
        close = [r for r in related if r.kind == "INCIDENT" and r.score >= config.RELATED_THRESHOLD]
        o.summary_vi = (f"Giống vụ {close[0].id} ({close[0].score:.2f})." if close
                        else "Không có vụ đủ giống trong kho.")
    if close:
        inc = s.get(Incident, close[0].id)
        cls = "SUSPECTED_FRAUD" if inc is not None and inc.mode in ("MANIPULATION", "COMPROMISE") else "UNCERTAIN"
        expl = (f"{CLASS_VI[cls]}: nội dung giống vụ đã được báo cáo {close[0].id} (điểm {close[0].score:.2f}). "
                "Hãy kiểm tra qua kênh chính thức trước khi chuyển.")
        return RiskAssessResponse(path="SIMILAR_CASE", classification=cls, related=related, steps=tr.steps,
                                  explanation_vi=expl,
                                  case_id=_open_case(s, p, req, note_masked, cls, "SIMILAR_CASE", expl, related, tr, 0))

    # 3) tình huống lạ: 1 lần gọi AI, chỉ khi có ngữ cảnh
    if not ctx_masked and not req.image_base64:
        return RiskAssessResponse(path="NO_SIGNAL", classification="UNCERTAIN", explanation_vi=NO_SIGNAL_VI,
                                  related=related, steps=tr.steps)
    async with tr.step("RISK", "llm_assess", "LLM") as o:
        masked = mask_pii("\n".join(x for x in (req.context_text or "", f"Nội dung chuyển khoản: {req.transfer_note}") if x))
        result = await analyze_incident(masked.text, req.image_base64, masked.otp_mentioned, [])
        a: IncidentAnalysis = result.analysis
        o.summary_vi = ("AI phân tích ngữ cảnh" + (" (một phần dùng dự phòng)" if result.degraded else "")
                        + f": {containment.compute_mode(a)}.")
    related2 = related
    if a.tactic_summary_vi:
        related2 = await retrieve_related(s, p.workspace_id, query_text(a), family_key(a)) or related
        s.commit()
    cls = classify(a, related2)
    parts = [f"{CLASS_VI[cls]}: {a.tactic_summary_vi.rstrip('.')}."]
    if a.manipulation_cues:
        parts.append("Dấu hiệu: " + ", ".join(a.manipulation_cues[:4]) + ".")
    if cls == "LIKELY_LEGIT":
        parts.append("Không thấy dấu hiệu thao túng trong ngữ cảnh đã gửi.")
    else:
        parts.append("Bạn tự chọn tiếp tục hay hủy; nếu có người hối thúc, hãy dừng lại và gọi kênh chính thức.")
    expl = " ".join(parts)
    return RiskAssessResponse(path="NOVEL", classification=cls, explanation_vi=expl, related=related2, steps=tr.steps,
                              llm_calls=1, degraded=result.degraded,
                              case_id=_open_case(s, p, req, note_masked, cls, "NOVEL", expl, related2, tr, 1))


def _open_case(s: Session, p: Principal, req: RiskAssessRequest, note_masked: str, cls: str, path: str, expl: str,
               related: list, tr: Tracer, llm_calls: int) -> str | None:
    """Mở hồ sơ RISK_ASSESS khi nghi hoặc chưa rõ; lượt chạy ghi đúng các bước vừa thực thi."""
    if cls not in ("SUSPECTED_FRAUD", "UNCERTAIN"):
        return None
    case = CaseRecord(id=new_id("CASE"), workspace_id=p.workspace_id, source="RISK_ASSESS", status="NEEDS_REVIEW",
                      classification=cls, explanation_vi=expl,
                      related_json=[r.model_dump(mode="json") for r in related],
                      evidence_json={"text_masked": None, "transfer_note": note_masked, "amount_vnd": req.amount_vnd,
                                     "to_account_id": req.to_account_id, "path": path})
    run = AgentRun(id=new_id("RUN"), workspace_id=p.workspace_id, case_id=case.id, status="DONE",
                   steps_json=[st.model_dump(mode="json") for st in tr.steps], llm_calls=llm_calls,
                   finished_at=utcnow())
    s.add(case)
    s.add(run)
    s.commit()
    return case.id
