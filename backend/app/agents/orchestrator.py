"""Bộ điều phối có kiểm soát (docs/upgrade/01 §2, §5). Python thuần, chia node như đồ thị trạng thái.

- Tuần tự: một khóa cho mọi lượt chạy, đặt NGOÀI giới hạn 60 giây để thời gian chờ không ăn vào ngân sách.
- Ngân sách: ≤ 2 lần gọi LLM, 1 vòng sửa, 60 giây. Hết ngân sách: BUDGET_EXHAUSTED, hồ sơ sang NEEDS_REVIEW.
- Không gather các lượt kiểm thử (bài học lỗi 502 sáng 03/12).
"""

from __future__ import annotations

import asyncio
import logging

from sqlmodel import Session, select

from app import config
from app.agents.defense import defend
from app.agents.investigation import investigate
from app.agents.state import BudgetExhausted, CaseState, Tracer
from app.db import get_engine
from app.models import AgentRun, CaseRecord, utcnow

log = logging.getLogger("scamrelay.agents")

_locks: dict[int, asyncio.Lock] = {}


def _lock() -> asyncio.Lock:
    loop = asyncio.get_running_loop()
    lock = _locks.get(id(loop))
    if lock is None:
        lock = _locks[id(loop)] = asyncio.Lock()
    return lock


def latest_run(s: Session, case_id: str) -> AgentRun | None:
    return s.exec(select(AgentRun).where(AgentRun.case_id == case_id)
                  .order_by(AgentRun.started_at.desc())).first()


def _save_state(case: CaseRecord, st: CaseState) -> None:
    case.classification = st.classification
    case.novelty = st.novelty
    case.explanation_vi = st.explanation_vi
    case.missing_info_vi = list(st.missing_info_vi)
    case.related_json = [r.model_dump(mode="json") for r in st.related]
    case.proposal_json = st.proposal.model_dump(mode="json") if st.proposal else None
    case.updated_at = utcnow()


async def _pipeline(st: CaseState, s: Session, tr: Tracer) -> CaseState:
    st = await investigate(st, s, tr)
    case = s.get(CaseRecord, st.case_id)
    _save_state(case, st)                       # lưu phân loại sớm để frontend thấy trong lúc Defense chạy
    s.add(case)
    s.commit()
    return await defend(st, s, tr)


async def run_case(case_id: str) -> None:
    lock = _lock()
    if lock.locked():
        with Session(get_engine(), expire_on_commit=False) as s:
            run = latest_run(s, case_id)
            if run is not None:
                Tracer(s, run.id).add("ORCHESTRATOR", "queue", "DECISION",
                                      "Đang chờ lượt: một hồ sơ khác đang được xử lý.")
    async with lock:
        await _run_locked(case_id)


async def _run_locked(case_id: str) -> None:
    with Session(get_engine(), expire_on_commit=False) as s:
        case = s.get(CaseRecord, case_id)
        run = latest_run(s, case_id)
        if case is None or run is None or run.status != "RUNNING":
            return
        st = CaseState(case_id=case.id, workspace_id=case.workspace_id, incident_id=case.incident_id,
                       source=case.source, transaction_id=case.transaction_id)
        tr = Tracer(s, run.id)
        status, err = "DONE", None
        try:
            st = await asyncio.wait_for(_pipeline(st, s, tr), timeout=config.AGENT_RUN_TIMEOUT_S)
        except (asyncio.TimeoutError, BudgetExhausted) as e:
            status, err = "BUDGET_EXHAUSTED", ("Hết 60 giây của lượt chạy." if isinstance(e, asyncio.TimeoutError)
                                               else "Hết lượt gọi AI của lượt chạy.")
        except Exception as e:  # noqa: BLE001 — không để hồ sơ kẹt RUNNING; không ghi stacktrace hay PII
            log.warning("agent run failed: %s", type(e).__name__)
            status, err = "FAILED", "Tác tử gặp lỗi khi xử lý hồ sơ; chuyên viên có thể xem và tự xử lý."
        s.rollback()
        case = s.get(CaseRecord, case_id)
        run = s.get(AgentRun, run.id)
        tr = Tracer(s, run.id)
        if status != "DONE":
            tr.add("ORCHESTRATOR", "stop", "DECISION", err, status="FAILED")
            run = s.get(AgentRun, run.id)
        _save_state(case, st)
        case.status = "FAILED" if status == "FAILED" else "NEEDS_REVIEW"
        if status == "DONE":
            tr.add("ORCHESTRATOR", "handoff", "DECISION", "Dừng ở bước chờ chuyên viên duyệt.")
            run = s.get(AgentRun, run.id)
        run.status = status
        run.llm_calls = st.llm_calls
        run.finished_at = utcnow()
        s.add(case)
        s.add(run)
        s.commit()
