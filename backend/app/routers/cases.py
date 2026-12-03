"""Hồ sơ tác tử và đánh giá rủi ro trước khi chuyển (docs/upgrade/02). Kill switch: AGENT_CASES, RISK_ASSESS."""

from __future__ import annotations

from collections import Counter
from datetime import timedelta

from fastapi import APIRouter, BackgroundTasks, Depends
from sqlmodel import Session, select

from app import config
from app.agents.orchestrator import latest_run, run_case
from app.agents.state import Tracer
from app.core.preprocess import mask_pii
from app.db import get_session
from app.models import AgentRun, CaseRecord, Incident, RelayRuleRow, Transaction, new_id, utcnow
from app.routers import fraudops
from app.routers.deps import Principal, require_judge, session_principal
from app.routers.errors import ApiError
from app.schemas.case import (
    AgentRunView,
    CaseDecisionRequest,
    CaseDetail,
    CaseSummary,
    CreateCaseRequest,
    DefenseProposal,
    FeaturesResponse,
    OverviewResponse,
    RelatedItem,
    RiskAssessRequest,
    RiskAssessResponse,
)
from app.schemas.incident import IncidentAnalysis
from app.schemas.rule import ApproveRequest

router = APIRouter(tags=["Tác tử"])

DECIDABLE = ("NEEDS_REVIEW", "MORE_INFO", "FAILED")


def _need_agents() -> None:
    if not config.agent_cases_enabled():
        raise ApiError(503, "AGENT_DISABLED", "Tính năng tác tử đang tắt.")


def _case(s: Session, p: Principal, case_id: str) -> CaseRecord:
    case = s.get(CaseRecord, case_id)
    if case is None or case.workspace_id != p.workspace_id:
        raise ApiError(404, "CASE_NOT_FOUND", "Không tìm thấy hồ sơ.")
    return case


def _title(case: CaseRecord, analysis: IncidentAnalysis | None) -> str:
    if analysis is not None:
        t = " ".join(analysis.tactic_summary_vi.split())
        return t if len(t) <= 90 else t[:89].rstrip() + "…"
    if case.source == "RISK_ASSESS":
        return "Đánh giá trước khi chuyển"
    return "Đang điều tra"


def _analysis(s: Session, case: CaseRecord) -> IncidentAnalysis | None:
    inc = s.get(Incident, case.incident_id) if case.incident_id else None
    return IncidentAnalysis.model_validate(inc.analysis_json) if inc is not None and inc.analysis_json else None


def _summary(case: CaseRecord, analysis: IncidentAnalysis | None) -> dict:
    return dict(case_id=case.id, source=case.source, status=case.status, classification=case.classification,
                novelty=case.novelty, title_vi=_title(case, analysis),
                amount_vnd=(case.evidence_json or {}).get("amount_vnd"), created_at=case.created_at, is_seed=case.is_seed)


def _expire_stale(s: Session, case: CaseRecord, run: AgentRun | None) -> AgentRun | None:
    """Render khởi động lại sẽ giết background task: run RUNNING quá 120 giây thì đánh dấu FAILED, không quay mãi."""
    if run is None or run.status != "RUNNING":
        return run
    if (utcnow() - run.started_at).total_seconds() <= config.AGENT_STALE_RUN_S:
        return run
    Tracer(s, run.id).add("ORCHESTRATOR", "stale", "DECISION",
                          "Lượt chạy bị ngắt (máy chủ khởi động lại hoặc quá lâu); chuyên viên xem tiếp.", status="FAILED")
    run = s.get(AgentRun, run.id)
    run.status, run.finished_at = "FAILED", utcnow()
    if case.status == "INVESTIGATING":
        case.status = "NEEDS_REVIEW"
    s.add(run)
    s.add(case)
    s.commit()
    return run


def case_detail(case: CaseRecord, s: Session) -> CaseDetail:
    analysis = _analysis(s, case)
    run = _expire_stale(s, case, latest_run(s, case.id))
    return CaseDetail(
        **_summary(case, analysis), incident_id=case.incident_id, transaction_id=case.transaction_id,
        evidence=case.evidence_json or {}, analysis=analysis, explanation_vi=case.explanation_vi,
        missing_info_vi=case.missing_info_vi or [],
        related=[RelatedItem.model_validate(r) for r in (case.related_json or [])],
        proposal=DefenseProposal.model_validate(case.proposal_json) if case.proposal_json else None,
        run=AgentRunView(run_id=run.id, status=run.status, steps=run.steps_json or [], llm_calls=run.llm_calls,
                         started_at=run.started_at, finished_at=run.finished_at) if run else None,
        decisions=case.decision_json or [],
    )


# ---------------------------------------------------------------- công tắc


@router.get("/v1/features", response_model=FeaturesResponse, summary="Công tắc tính năng tác tử")
def features() -> FeaturesResponse:
    return FeaturesResponse(agent_cases=config.agent_cases_enabled(),
                            risk_assess=config.agent_cases_enabled() and config.risk_assess_enabled())


# ---------------------------------------------------------------- hồ sơ


@router.post("/v1/cases", response_model=CaseDetail, status_code=202, summary="Mở hồ sơ từ báo cáo, chạy tác tử nền",
             responses={403: {"description": "CONSENT_REQUIRED"}, 404: {"description": "INCIDENT_NOT_FOUND / "
                        "TRANSACTION_NOT_FOUND"}, 409: {"description": "CASE_EXISTS"}, 503: {"description": "AGENT_DISABLED"}})
async def create_case(req: CreateCaseRequest, background: BackgroundTasks, p: Principal = Depends(session_principal),
                      s: Session = Depends(get_session)) -> CaseDetail:
    _need_agents()
    inc = s.get(Incident, req.incident_id)
    if inc is None or inc.workspace_id != p.workspace_id:
        raise ApiError(404, "INCIDENT_NOT_FOUND", "Không tìm thấy hồ sơ sự cố.")
    if not inc.consent_handoff:
        raise ApiError(403, "CONSENT_REQUIRED", "Sự cố chưa được đồng ý chia sẻ sang FraudOps.")
    tx = None
    if req.transaction_id:
        tx = s.get(Transaction, req.transaction_id)
        if tx is None or tx.workspace_id != p.workspace_id:
            raise ApiError(404, "TRANSACTION_NOT_FOUND", "Không tìm thấy giao dịch.")
    old = s.exec(select(CaseRecord).where(CaseRecord.workspace_id == p.workspace_id,
                                          CaseRecord.incident_id == inc.id)).first()
    if old is not None:
        raise ApiError(409, "CASE_EXISTS", f"Báo cáo này đã có hồ sơ {old.id}.", [{"case_id": old.id}])
    evidence = {"text_masked": None, "transfer_note": mask_pii(tx.transfer_note).text if tx else None,
                "amount_vnd": tx.amount_vnd if tx else (inc.analysis_json or {}).get("money_lost_vnd"),
                "to_account_id": tx.to_account_id if tx else None}
    case = CaseRecord(id=new_id("CASE"), workspace_id=p.workspace_id, incident_id=inc.id,
                      transaction_id=tx.id if tx else None, source=req.source, status="INVESTIGATING",
                      evidence_json=evidence)
    run = AgentRun(id=new_id("RUN"), workspace_id=p.workspace_id, case_id=case.id, status="RUNNING")
    s.add(case)
    s.add(run)
    s.commit()
    detail = case_detail(case, s)
    s.commit()                     # nhả transaction đọc (SQLite) trước khi tác tử chạy nền ghi vào DB
    background.add_task(run_case, case.id)
    return detail


@router.get("/v1/cases", response_model=list[CaseSummary], summary="Danh sách hồ sơ (mới nhất trước)")
def list_cases(classification: str | None = None, status: str | None = None, p: Principal = Depends(require_judge),
               s: Session = Depends(get_session)) -> list[CaseSummary]:
    _need_agents()
    q = select(CaseRecord).where(CaseRecord.workspace_id == p.workspace_id)
    if classification:
        q = q.where(CaseRecord.classification == classification)
    if status:
        q = q.where(CaseRecord.status == status)
    rows = s.exec(q.order_by(CaseRecord.created_at.desc()).limit(100)).all()
    return [CaseSummary(**_summary(c, _analysis(s, c))) for c in rows]


@router.get("/v1/cases/{case_id}", response_model=CaseDetail, summary="Chi tiết hồ sơ và lượt chạy tác tử")
def get_case(case_id: str, p: Principal = Depends(require_judge), s: Session = Depends(get_session)) -> CaseDetail:
    _need_agents()
    return case_detail(_case(s, p, case_id), s)


@router.post("/v1/cases/{case_id}/decision", response_model=CaseDetail, summary="Chuyên viên quyết định hồ sơ",
             responses={409: {"description": "CASE_NOT_READY / lỗi duyệt luật trả nguyên văn (APPROVE_LOCKED, "
                                             "REGRESSION_REQUIRED, CORROBORATION_REQUIRED, INVALID_STAGE_TRANSITION)"}})
async def decide(case_id: str, req: CaseDecisionRequest, p: Principal = Depends(require_judge),
                 s: Session = Depends(get_session)) -> CaseDetail:
    _need_agents()
    case = _case(s, p, case_id)
    if case.status not in DECIDABLE:
        raise ApiError(409, "CASE_NOT_READY", "Hồ sơ đang được tác tử xử lý hoặc đã đóng.")
    proposal = DefenseProposal.model_validate(case.proposal_json) if case.proposal_json else None
    note = (req.note_vi or "").strip() or None
    summary = {"APPROVE": "Chuyên viên duyệt", "REJECT": "Chuyên viên từ chối",
               "REQUEST_INFO": "Chuyên viên yêu cầu điều tra thêm", "REVISE": "Chuyên viên mở editor để sửa luật"}[req.action]

    if req.action == "APPROVE":
        rule_id = proposal.rule_id if proposal and proposal.action in ("NEW_RULE", "UPDATE") else None
        if rule_id is not None:
            row = s.get(RelayRuleRow, rule_id)
            if row is None or row.workspace_id != p.workspace_id:
                raise ApiError(404, "RULE_NOT_FOUND", "Không tìm thấy luật của hồ sơ.")
            if req.apply_fix:
                if proposal.fix_applied is None:
                    raise ApiError(409, "NO_FIX", "Hồ sơ không có phương án sửa để áp.")
                # chạy dưới principal của NGƯỜI DUYỆT: nhật ký ghi EDITED đúng người
                await fraudops.edit_draft(rule_id, proposal.fix_applied.draft, p=p, s=s)
                await fraudops.regression_test(rule_id, p=p, s=s)
            ap = fraudops.approve(rule_id, ApproveRequest(stage=req.stage, ttl_hours=req.ttl_hours,
                                                          override_reason=req.override_reason), p=p, s=s)
            summary = (f"{p.username} duyệt luật {rule_id} ở mức {req.stage}"
                       + (" sau khi áp phương án sửa" if req.apply_fix else "")
                       + f" (AI {ap.clock.ai_seconds:.1f} giây, con người {ap.clock.human_seconds:.1f} giây).")
        else:
            summary = f"{p.username} duyệt và đóng hồ sơ (không có luật mới cần kích hoạt)."
        case = s.get(CaseRecord, case_id)
        case.status = "APPROVED"
    elif req.action == "REJECT":
        case.status = "REJECTED"
    elif req.action == "REQUEST_INFO":
        case.status = "MORE_INFO"
    else:
        case.status = "NEEDS_REVIEW"
    entry = {"action": req.action, "by": p.username, "at": utcnow().isoformat(), "note_vi": note}
    if req.action == "APPROVE":
        entry.update(stage=req.stage, apply_fix=req.apply_fix)
    case.decision_json = [*(case.decision_json or []), entry]
    case.updated_at = utcnow()
    s.add(case)
    s.commit()
    run = latest_run(s, case.id)
    if run is not None:
        Tracer(s, run.id).add("ORCHESTRATOR", "human_decision", "HUMAN", summary if summary.endswith(".") else summary + ".")
    return case_detail(s.get(CaseRecord, case_id), s)


# ---------------------------------------------------------------- tổng quan (P2)


@router.get("/v1/fraudops/overview", response_model=OverviewResponse, summary="Tổng quan hồ sơ và lượt chạy tác tử")
def overview(p: Principal = Depends(require_judge), s: Session = Depends(get_session)) -> OverviewResponse:
    _need_agents()
    cases = s.exec(select(CaseRecord).where(CaseRecord.workspace_id == p.workspace_id)).all()
    since = utcnow() - timedelta(hours=24)
    runs = [r for r in s.exec(select(AgentRun).where(AgentRun.workspace_id == p.workspace_id)).all()
            if r.started_at >= since]
    active = s.exec(select(RelayRuleRow.id).where(RelayRuleRow.workspace_id == p.workspace_id,
                                                  RelayRuleRow.stage.in_(("ASK_ONLY", "ENFORCE_HOLD")))).all()
    return OverviewResponse(
        cases_by_classification=dict(Counter(c.classification for c in cases if c.classification)),
        cases_by_status=dict(Counter(c.status for c in cases)), active_rules=len(active),
        runs_last_24h=len(runs), llm_calls_last_24h=sum(r.llm_calls for r in runs))


# ---------------------------------------------------------------- đánh giá trước khi chuyển (P1)


@router.post("/v1/risk/assess", response_model=RiskAssessResponse, summary="Đánh giá rủi ro trước khi chuyển",
             description="Không tạo giao dịch, không đổi quyết định gateway. Người dùng tự chọn tiếp tục hay hủy.")
async def risk_assess(req: RiskAssessRequest, p: Principal = Depends(session_principal),
                      s: Session = Depends(get_session)) -> RiskAssessResponse:
    from app.agents.risk import assess
    from app.routers.incidents import MAX_IMAGE_B64

    if not (config.agent_cases_enabled() and config.risk_assess_enabled()):
        raise ApiError(503, "AGENT_DISABLED", "Tính năng đánh giá rủi ro đang tắt.")
    if req.image_base64 and len(req.image_base64) > MAX_IMAGE_B64:
        raise ApiError(413, "IMAGE_TOO_LARGE", "Ảnh quá lớn (tối đa 4MB).")
    return await assess(s, p, req)
