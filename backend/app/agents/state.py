"""State của một lượt chạy và trace bền vững (docs/upgrade/01 §3)."""

from __future__ import annotations

import time
from contextlib import asynccontextmanager
from typing import AsyncIterator, Literal

from pydantic import BaseModel, ConfigDict, Field
from sqlmodel import Session

from app.models import AgentRun, utcnow
from app.routers.deps import Principal
from app.schemas.case import AgentName, AgentStep, Classification, DefenseProposal, Novelty, RelatedItem, StepKind
from app.schemas.incident import IncidentAnalysis


def agent_principal(workspace_id: str) -> Principal:
    """Principal của tác tử khi gọi route function fraudops: nhật ký luật ghi actor "agent"."""
    return Principal(workspace_id=workspace_id, username="agent", session_key="agent")


class BudgetExhausted(RuntimeError):
    pass


class CaseState(BaseModel):
    model_config = ConfigDict(arbitrary_types_allowed=True)

    case_id: str
    workspace_id: str
    incident_id: str | None = None
    source: str = "USER_REPORT"
    transaction_id: str | None = None
    analysis: IncidentAnalysis | None = None
    tactic_family: str | None = None
    mode: str | None = None
    related: list[RelatedItem] = []
    external_hits: list[str] = []
    classification: Classification | None = None
    novelty: Novelty | None = None
    explanation_vi: str = ""
    missing_info_vi: list[str] = []
    proposal: DefenseProposal | None = None
    llm_calls: int = 0
    started: float = Field(default_factory=time.perf_counter)


class StepOutcome:
    """Node điền summary_vi/status trong khối `async with tracer.step(...)`."""

    def __init__(self, summary_vi: str = "") -> None:
        self.summary_vi = summary_vi
        self.status: Literal["OK", "SKIPPED", "FAILED"] = "OK"
        self.simulated = False


class Tracer:
    """Ghi AgentStep vào AgentRun.steps_json và commit sau mỗi bước để frontend poll thấy tiến trình."""

    def __init__(self, s: Session, run_id: str | None) -> None:
        self.s, self.run_id = s, run_id
        self.steps: list[AgentStep] = []

    def _persist(self, step: AgentStep) -> None:
        self.steps.append(step)
        if self.run_id is None:
            return
        run = self.s.get(AgentRun, self.run_id)
        if run is None:
            return
        run.steps_json = [*(run.steps_json or []), step.model_dump(mode="json")]   # list mới để SQLAlchemy nhận đổi
        self.s.add(run)
        self.s.commit()

    def seq(self) -> int:
        if self.run_id is not None:
            run = self.s.get(AgentRun, self.run_id)
            if run is not None:
                return len(run.steps_json or []) + 1
        return len(self.steps) + 1

    def add(self, agent: AgentName, node: str, kind: StepKind, summary_vi: str, *, ms: int = 0,
            status: Literal["OK", "SKIPPED", "FAILED"] = "OK", simulated: bool = False) -> None:
        self._persist(AgentStep(seq=self.seq(), agent=agent, node=node, kind=kind, status=status, summary_vi=summary_vi,
                                ms=ms, at=utcnow(), simulated=simulated))

    @asynccontextmanager
    async def step(self, agent: AgentName, node: str, kind: StepKind) -> AsyncIterator[StepOutcome]:
        out = StepOutcome()
        t0 = time.perf_counter()
        try:
            yield out
        except BaseException:
            out.status = "FAILED"
            if not out.summary_vi:
                out.summary_vi = "Bước này gặp lỗi."
            self._record(agent, node, kind, out, t0)
            raise
        self._record(agent, node, kind, out, t0)

    def _record(self, agent: AgentName, node: str, kind: StepKind, out: StepOutcome, t0: float) -> None:
        try:
            self.add(agent, node, kind, out.summary_vi or node, ms=int((time.perf_counter() - t0) * 1000),
                     status=out.status, simulated=out.simulated)
        except Exception:  # noqa: BLE001 — session có thể đang hỏng sau lỗi; orchestrator ghi lại sau rollback
            self.s.rollback()
