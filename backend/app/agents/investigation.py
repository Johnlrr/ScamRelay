"""Tác tử Investigation (docs/upgrade/01 §4): dùng lại phân tích của báo cáo → truy xuất → phân loại → mức mới.

Phân loại và mức mới là quy tắc code, xác định. "Không khớp" không bao giờ được coi là an toàn.
"""

from __future__ import annotations

from sqlmodel import Session

from app import config
from app.agents import external_check as ext
from app.agents.retrieval import LIVE_STAGES, family_of, retrieve_related
from app.agents.state import CaseState, Tracer
from app.core import containment
from app.models import Incident
from app.schemas.case import RelatedItem
from app.schemas.incident import IncidentAnalysis

CLASS_VI = {"SUSPECTED_FRAUD": "Nghi lừa đảo", "LIKELY_LEGIT": "Có vẻ hợp lệ", "UNCERTAIN": "Chưa rõ"}
NOVELTY_VI = {"KNOWN": "thủ đoạn đã biết, đã có luật đang chạy", "EVOLUTION": "biến thể của thủ đoạn đã gặp",
              "NEW": "thủ đoạn mới, chưa có trong kho"}
PROV_VI = {"OBSERVED_IN_EVIDENCE": "thấy trong bằng chứng", "USER_REPORTED": "người dùng kể",
           "INFERRED": "suy luận", "UNKNOWN": "chưa rõ nguồn"}


def query_text(a: IncidentAnalysis) -> str:
    return " ".join([a.tactic_summary_vi, *a.manipulation_cues]).strip()


def family_key(a: IncidentAnalysis) -> str:
    return a.tactic_slug if a.tactic_family == "OTHER_NEW" and a.tactic_slug else a.tactic_family


def classify(a: IncidentAnalysis, related: list[RelatedItem]) -> str:
    mode = containment.compute_mode(a)
    if mode in ("MANIPULATION", "COMPROMISE"):
        return "SUSPECTED_FRAUD"
    close = any(r.score >= config.RELATED_THRESHOLD for r in related if r.method != "FAMILY")
    if (not a.manipulation_cues and not close
            and a.otp_or_password_disclosed != "YES" and a.remote_app_installed != "YES"):
        return "LIKELY_LEGIT"
    return "UNCERTAIN"


def novelty(s: Session, family: str | None, related: list[RelatedItem]) -> tuple[str, RelatedItem | None]:
    """KNOWN: luật đang chạy cùng họ và điểm ≥ SEMANTIC_THRESHOLD. EVOLUTION: cùng họ, hoặc 0.75 ≤ điểm < 0.90."""
    same = [r for r in related if family and family_of(s, r) == family]
    for r in same:
        if r.kind == "RULE" and r.rule_stage in LIVE_STAGES and r.score >= config.SEMANTIC_THRESHOLD:
            return "KNOWN", r
    if same:
        rules = [r for r in same if r.kind == "RULE"]
        return "EVOLUTION", (max(rules, key=lambda r: r.score) if rules else None)
    if any(config.RELATED_THRESHOLD <= r.score < config.SEMANTIC_THRESHOLD for r in related if r.method != "FAMILY"):
        return "EVOLUTION", None
    return "NEW", None


def missing_info(a: IncidentAnalysis) -> list[str]:
    out = []
    if a.otp_or_password_disclosed == "UNKNOWN":
        out.append("Chưa rõ người dùng đã đọc mã OTP hoặc mật khẩu hay chưa.")
    if a.remote_app_installed == "UNKNOWN":
        out.append("Chưa rõ người dùng có cài ứng dụng điều khiển từ xa hay không.")
    if not any(f.provenance == "OBSERVED_IN_EVIDENCE" for f in a.facts):
        out.append("Chưa có tình tiết nào thấy trực tiếp trong bằng chứng (ảnh hoặc đoạn chat).")
    if not a.money_lost_vnd and not a.money_requested_vnd:
        out.append("Chưa rõ số tiền bị đòi hoặc đã mất.")
    return out


def explain(a: IncidentAnalysis, classification: str, nov: str, related: list[RelatedItem], ext_hits: list[str],
            upgraded: bool) -> str:
    parts = [f"{CLASS_VI[classification]}: {a.tactic_summary_vi.rstrip('.')}."]
    facts = [f"{f.text.rstrip('.')} ({PROV_VI.get(f.provenance, f.provenance)})" for f in a.facts[:3]]
    if facts:
        parts.append("Tình tiết: " + "; ".join(facts) + ".")
    if a.manipulation_cues:
        parts.append("Dấu hiệu thao túng: " + ", ".join(a.manipulation_cues[:4]) + ".")
    close = [r for r in related if r.method != "FAMILY" and r.score >= config.RELATED_THRESHOLD]
    if close:
        parts.append("Liên quan: " + ", ".join(f"{r.id} ({r.score:.2f})" for r in close[:3]) + ".")
    parts.append(f"Mức mới: {NOVELTY_VI[nov]}.")
    if upgraded and ext_hits:
        parts.append(f"Nâng lên Nghi lừa đảo {ext.SOURCE_SUFFIX_VI}: {ext_hits[0]}")
    return " ".join(parts)


async def investigate(state: CaseState, s: Session, tr: Tracer) -> CaseState:
    async with tr.step("INVESTIGATION", "analyze", "TOOL") as o:
        inc = s.get(Incident, state.incident_id) if state.incident_id else None
        if inc is None or not inc.analysis_json:
            raise RuntimeError("thiếu phân tích của báo cáo")
        state.analysis = IncidentAnalysis.model_validate(inc.analysis_json)
        state.tactic_family = family_key(state.analysis)
        state.mode = inc.mode
        o.summary_vi = f"Dùng phân tích của báo cáo {inc.id} (không gọi lại AI)."
    a = state.analysis

    async with tr.step("INVESTIGATION", "retrieve_related", "TOOL") as o:
        state.related = await retrieve_related(s, state.workspace_id, query_text(a), state.tactic_family,
                                               exclude_incident_id=state.incident_id)
        s.commit()
        n_inc = sum(r.kind == "INCIDENT" for r in state.related)
        method = state.related[0].method if state.related else "EMBEDDING"
        o.summary_vi = (f"Tìm thấy {n_inc} vụ và {len(state.related) - n_inc} luật liên quan "
                        f"({'embedding' if method == 'EMBEDDING' else 'trigram' if method == 'TRIGRAM' else 'cùng họ'})."
                        if state.related else "Kho chưa có vụ hay luật liên quan.")

    classification = classify(a, state.related)
    upgraded = False
    async with tr.step("INVESTIGATION", "external_check", "TOOL") as o:
        o.simulated = True
        state.external_hits = ext.external_check(a.tactic_family)
        new = ext.upgrade(classification, state.external_hits)
        upgraded = new != classification
        classification = new
        o.summary_vi = (f"{len(state.external_hits)} cảnh báo khớp họ thủ đoạn (mô phỏng)"
                        + ("; nâng phân loại lên Nghi lừa đảo." if upgraded else ".")
                        if state.external_hits else "Không có cảnh báo khớp họ thủ đoạn (mô phỏng).")

    async with tr.step("INVESTIGATION", "classify", "DECISION") as o:
        state.classification = classification
        nov, _ = novelty(s, state.tactic_family, state.related)
        state.novelty = nov
        state.missing_info_vi = missing_info(a)
        state.explanation_vi = explain(a, classification, nov, state.related, state.external_hits, upgraded)
        o.summary_vi = f"Phân loại: {CLASS_VI[classification]}; mức mới: {NOVELTY_VI[nov]}."
    return state
