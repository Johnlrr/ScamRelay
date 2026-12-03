"""Schema hồ sơ tác tử (docs/upgrade/02 §3). Hợp đồng với frontend: chỉ thêm trường tùy chọn."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import Strict
from app.schemas.incident import IncidentAnalysis
from app.schemas.rule import FixSuggestion, RegressionResult

AgentName = Literal["RISK", "INVESTIGATION", "DEFENSE", "ORCHESTRATOR"]
StepKind = Literal["TOOL", "LLM", "DECISION", "HUMAN"]
CaseStatus = Literal["NEW", "INVESTIGATING", "NEEDS_REVIEW", "APPROVED", "REJECTED", "MORE_INFO", "FAILED"]
Classification = Literal["SUSPECTED_FRAUD", "LIKELY_LEGIT", "UNCERTAIN"]
Novelty = Literal["KNOWN", "EVOLUTION", "NEW"]
RunStatus = Literal["RUNNING", "DONE", "FAILED", "BUDGET_EXHAUSTED"]


class AgentStep(BaseModel):
    seq: int
    agent: AgentName
    node: str
    kind: StepKind
    status: Literal["OK", "SKIPPED", "FAILED"]
    summary_vi: str                                    # 1 câu, không PII
    ms: int
    at: datetime
    simulated: bool = False                            # bước giả lập: UI hiện chip "Mô phỏng"


class RelatedItem(BaseModel):
    kind: Literal["INCIDENT", "RULE"]
    id: str
    title_vi: str
    score: float
    method: Literal["EMBEDDING", "TRIGRAM", "FAMILY"]
    rule_stage: str | None = None


class DefenseProposal(BaseModel):
    action: Literal["REUSE", "UPDATE", "NEW_RULE", "NONE"]
    rule_id: str | None = None
    based_on_rule_id: str | None = None
    reason_vi: str
    regression: RegressionResult | None = None          # của phương án sửa (thử trên bản sao)
    regression_before: RegressionResult | None = None   # luật vừa biên dịch
    fix_applied: FixSuggestion | None = None            # phương án ĐỀ XUẤT, CHƯA áp


class AgentRunView(BaseModel):
    run_id: str
    status: RunStatus
    steps: list[AgentStep]
    llm_calls: int
    started_at: datetime
    finished_at: datetime | None


class CaseSummary(BaseModel):
    case_id: str
    source: str
    status: CaseStatus
    classification: Classification | None
    novelty: Novelty | None
    title_vi: str
    amount_vnd: int | None
    created_at: datetime
    is_seed: bool


class CaseDetail(CaseSummary):
    incident_id: str | None
    transaction_id: str | None
    evidence: dict
    analysis: IncidentAnalysis | None
    explanation_vi: str
    missing_info_vi: list[str]
    related: list[RelatedItem]
    proposal: DefenseProposal | None
    run: AgentRunView | None
    decisions: list[dict]


class CreateCaseRequest(Strict):
    incident_id: str
    transaction_id: str | None = None
    source: Literal["POST_TX_REPORT", "USER_REPORT"] = "USER_REPORT"


class CaseDecisionRequest(Strict):
    action: Literal["APPROVE", "REJECT", "REQUEST_INFO", "REVISE"]
    stage: Literal["ASK_ONLY", "ENFORCE_HOLD"] = "ASK_ONLY"
    apply_fix: bool = False
    ttl_hours: int = Field(24, ge=1, le=72)
    override_reason: str | None = None
    note_vi: str | None = Field(None, max_length=500)


class FeaturesResponse(BaseModel):
    agent_cases: bool
    risk_assess: bool


class RiskAssessRequest(Strict):
    wallet_id: str
    to_account_id: str
    amount_vnd: int = Field(gt=0, le=50_000_000)
    transfer_note: str = Field("", max_length=120)
    context_text: str | None = Field(None, max_length=6000)
    image_base64: str | None = None


class RiskAssessResponse(BaseModel):
    path: Literal["KNOWN_RULE", "SIMILAR_CASE", "NOVEL", "NO_SIGNAL"]
    classification: Classification
    explanation_vi: str
    matched_rule_id: str | None = None
    related: list[RelatedItem] = []
    case_id: str | None = None
    steps: list[AgentStep] = []
    llm_calls: int = 0
    degraded: bool = False                             # thêm (tùy chọn): phân tích AI dùng dự phòng


class OverviewResponse(BaseModel):
    cases_by_classification: dict[str, int]
    cases_by_status: dict[str, int]
    active_rules: int
    runs_last_24h: int
    llm_calls_last_24h: int
