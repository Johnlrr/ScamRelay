"""Tác tử: hồ sơ, Investigation, Defense, duyệt, Risk Assessment (docs/upgrade/04 B7).

LLM mock (analyze trả HKD, compile gặp 429 → output thật đã lưu). Embedding: không có embedder → trigram/seed.
DB: SQLite tạm cho mỗi test. Không gọi mạng.
"""

from __future__ import annotations

import asyncio
import copy
import json

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app import config, db
from app.agents import external_check as ext
from app.agents.investigation import classify
from app.agents.orchestrator import run_case
from app.ai import llm_client
from app.ai.llm_client import LLMRateLimited
from app.core import gateway as core_gateway
from app.models import AgentRun, CaseRecord, Incident, RelayRuleRow, RuleEvent, Workspace, new_id
from app.routers import fraudops
from app.routers.deps import reset_workspace
from app.schemas.incident import IncidentAnalysis
from tests._fixtures import HKD_ANALYSIS, FakeLLM

LAN_CHAT = "Cán bộ thuế gọi bảo đóng 1,8 triệu phí xác minh hộ kinh doanh, không đóng sẽ khóa mã số thuế."
HUNG_TX = {"wallet_id": "W-HUNG", "to_account_id": "ACC-OLD-7731", "amount_vnd": 1_200_000,
           "transfer_note": "xac thuc ho so cap nhat thue HKD"}
LEGIT_ANALYSIS = {
    "tactic_family": "OTHER_NEW", "tactic_slug": "GIAO_DICH_THUONG", "tactic_summary_vi": "Thanh toán tiền điện hàng tháng.",
    "money_lost_vnd": None, "money_requested_vnd": None, "otp_or_password_disclosed": "NO",
    "remote_app_installed": "NO", "facts": [], "manipulation_cues": [],
}
LIVE = ("ASK_ONLY", "ENFORCE_HOLD")


@pytest.fixture
def llm():
    fake = FakeLLM()
    llm_client.set_llm(fake)
    yield fake
    llm_client.set_llm(None)


@pytest.fixture
def client(tmp_path, monkeypatch, llm):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("AGENT_CASES", raising=False)
    monkeypatch.delenv("RISK_ASSESS", raising=False)
    monkeypatch.setattr(config, "JUDGE_ACCOUNTS", "judge_01:pw1,judge_02:pw2")
    db.set_engine(db.make_engine(f"sqlite:///{tmp_path / 't.db'}"))
    core_gateway.clear_anchor_cache()
    from app.main import app

    with TestClient(app) as c:
        yield c
    core_gateway.clear_anchor_cache()


def login(c: TestClient, user: str = "judge_01", pw: str = "pw1") -> dict:
    r = c.post("/v1/auth/login", json={"username": user, "password": pw})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def report(c, h, llm, analysis=HKD_ANALYSIS, consent=True, compile_reply=LLMRateLimited("429")) -> str:
    """Cô Lan báo cáo (analyze); hàng đợi LLM thêm câu trả lời cho lần compile của tác tử."""
    llm.responses.append(copy.deepcopy(analysis))
    if compile_reply is not None:
        llm.responses.append(compile_reply)
    r = c.post("/v1/incidents/analyze", headers=h, json={
        "text": LAN_CHAT, "is_proxy": True, "protect_wallet_id": "W-LAN", "consent_handoff": consent})
    assert r.status_code == 200, r.text
    return r.json()["incident_id"]


def open_case(c, h, llm, **kw) -> dict:
    inc = report(c, h, llm, **kw)
    r = c.post("/v1/cases", headers=h, json={"incident_id": inc, "source": "USER_REPORT"})
    assert r.status_code == 202, r.text
    return c.get(f"/v1/cases/{r.json()['case_id']}", headers=h).json()   # TestClient chạy xong background task


def session() -> Session:
    return Session(db.get_engine())


# ---------------------------------------------------------------- 1, 2: chạy thật, không kích hoạt luật


def test_case_runs_to_needs_review_with_trace(client, llm):
    h = login(client)
    inc = report(client, h, llm)
    r = client.post("/v1/cases", headers=h, json={"incident_id": inc, "source": "POST_TX_REPORT"})
    created = r.json()
    assert r.status_code == 202 and created["status"] == "INVESTIGATING" and created["run"]["status"] == "RUNNING"
    case = client.get(f"/v1/cases/{created['case_id']}", headers=h).json()   # TestClient chạy xong background task
    assert case["status"] == "NEEDS_REVIEW", case
    run = case["run"]
    assert run["status"] == "DONE" and len(run["steps"]) >= 4 and run["llm_calls"] <= 2
    nodes = [s["node"] for s in run["steps"]]
    assert nodes[:2] == ["analyze", "retrieve_related"] and "compile_rule" in nodes and "regression_test" in nodes
    assert case["classification"] == "SUSPECTED_FRAUD" and case["novelty"] == "NEW"
    p = case["proposal"]
    assert p["action"] == "NEW_RULE" and p["rule_id"] and p["regression_before"]["benign_checked"] >= 200
    with session() as s:
        assert s.get(RelayRuleRow, p["rule_id"]).stage in ("SHADOW_LOG", "DRAFT_INVALID")
    assert case["explanation_vi"] and case["missing_info_vi"]
    listed = client.get("/v1/cases", headers=h).json()
    assert [x["case_id"] for x in listed] == [created["case_id"]]
    assert client.get("/v1/cases?classification=LIKELY_LEGIT", headers=h).json() == []


def test_agent_never_activates_rule(client, llm):
    h = login(client)
    case = open_case(client, h, llm)
    with session() as s:
        rules = s.exec(select(RelayRuleRow)).all()
        assert rules and all(r.stage not in LIVE for r in rules)
        assert all(not r.approvals for r in rules)
        events = s.exec(select(RuleEvent).where(RuleEvent.rule_id == case["case_id"])).all()
        assert not [e for e in events if e.event in ("APPROVED", "EDITED")]
        by_agent = s.exec(select(RuleEvent).where(RuleEvent.actor == "agent")).all()
        assert {e.event for e in by_agent} <= {"COMPILED", "TESTED", "FIX_SUGGESTED"}


# ---------------------------------------------------------------- 3, 14: duyệt (có áp phương án) → người sau được bảo vệ


def test_approve_with_fix_protects_next_user_and_logs_reviewer(client, llm):
    h = login(client)
    case = open_case(client, h, llm)
    p = case["proposal"]
    assert p["fix_applied"] is not None and p["regression"]["benign_flagged"] < p["regression_before"]["benign_flagged"]

    # không áp phương án: lỗi duyệt cũ trả nguyên văn
    r = client.post(f"/v1/cases/{case['case_id']}/decision", headers=h, json={"action": "APPROVE", "stage": "ASK_ONLY"})
    assert r.status_code == 409 and r.json()["error"]["code"] == "APPROVE_LOCKED"

    r = client.post(f"/v1/cases/{case['case_id']}/decision", headers=h,
                    json={"action": "APPROVE", "stage": "ASK_ONLY", "apply_fix": True, "note_vi": "Đã xem kết quả."})
    assert r.status_code == 200, r.text
    done = r.json()
    assert done["status"] == "APPROVED" and done["decisions"][-1]["by"] == "judge_01"
    assert done["run"]["steps"][-1]["kind"] == "HUMAN"
    with session() as s:
        row = s.get(RelayRuleRow, p["rule_id"])
        assert row.stage == "ASK_ONLY" and row.edited_by_human
        edited = s.exec(select(RuleEvent).where(RuleEvent.rule_id == row.id, RuleEvent.event == "EDITED")).all()
        assert [e.actor for e in edited] == ["judge_01"]                                   # test 14
        approved = s.exec(select(RuleEvent).where(RuleEvent.rule_id == row.id, RuleEvent.event == "APPROVED")).all()
        assert [e.actor for e in approved] == ["judge_01"]

    r = client.post("/v1/gateway/evaluate-transfer", headers=h, json=HUNG_TX).json()     # test 3
    assert r["status"] == "CHALLENGE_JIT", r

    r = client.post(f"/v1/cases/{case['case_id']}/decision", headers=h, json={"action": "REJECT"})
    assert r.status_code == 409 and r.json()["error"]["code"] == "CASE_NOT_READY"


# ---------------------------------------------------------------- 4: phân loại


def test_likely_legit_does_not_compile(client, llm):
    h = login(client)
    case = open_case(client, h, llm, analysis=LEGIT_ANALYSIS, compile_reply=None)
    case = client.get(f"/v1/cases/{case['case_id']}", headers=h).json()
    assert case["classification"] == "LIKELY_LEGIT" and case["status"] == "NEEDS_REVIEW"
    assert case["proposal"]["action"] == "NONE" and case["run"]["llm_calls"] == 0
    assert "compile_rule" not in [s["node"] for s in case["run"]["steps"]]
    with session() as s:
        assert s.exec(select(RelayRuleRow)).all() == []


def test_classify_rules():
    a = IncidentAnalysis.model_validate(LEGIT_ANALYSIS)
    assert classify(a, []) == "LIKELY_LEGIT"
    assert classify(IncidentAnalysis.model_validate(HKD_ANALYSIS), []) == "SUSPECTED_FRAUD"
    unknown = IncidentAnalysis.model_validate({**LEGIT_ANALYSIS, "remote_app_installed": "UNKNOWN",
                                               "otp_or_password_disclosed": "UNKNOWN"})
    assert classify(unknown, []) == "LIKELY_LEGIT"
    from app.schemas.case import RelatedItem
    close = [RelatedItem(kind="INCIDENT", id="INC-1", title_vi="x", score=0.8, method="TRIGRAM")]
    assert classify(a, close) == "UNCERTAIN"                       # giống vụ cũ thì không coi là hợp lệ


def test_external_check_only_upgrades():
    """B8b: giả lập chỉ nâng UNCERTAIN → SUSPECTED_FRAUD, không bao giờ tạo LIKELY_LEGIT; không có link/hotline."""
    hits = ext.external_check("FAKE_HKD_TAX_VERIFICATION")
    assert hits
    for c in ("SUSPECTED_FRAUD", "LIKELY_LEGIT", "UNCERTAIN", None):
        for h in (hits, []):
            out = ext.upgrade(c, h)
            assert out != "LIKELY_LEGIT" or c == "LIKELY_LEGIT"
    assert ext.upgrade("UNCERTAIN", hits) == "SUSPECTED_FRAUD"
    assert ext.upgrade("LIKELY_LEGIT", hits) == "LIKELY_LEGIT"
    assert ext.external_check("OTHER_NEW") == [] and ext.external_check(None) == []
    raw = ext.MOCK_PATH.read_text(encoding="utf-8")
    assert "http" not in raw and not any(ch.isdigit() for ch in json.loads(raw)["entries"].__repr__())


# ---------------------------------------------------------------- 5, 12: ngân sách và AI quá tải


def test_timeout_budget_exhausted(client, llm, monkeypatch):
    async def slow(_analysis):
        await asyncio.sleep(2)

    monkeypatch.setattr(config, "AGENT_RUN_TIMEOUT_S", 0.3)
    monkeypatch.setattr(fraudops, "compile_rule", slow)
    h = login(client)
    case = open_case(client, h, llm, compile_reply=None)
    case = client.get(f"/v1/cases/{case['case_id']}", headers=h).json()
    assert case["run"]["status"] == "BUDGET_EXHAUSTED" and case["status"] == "NEEDS_REVIEW"
    assert case["classification"] == "SUSPECTED_FRAUD"                 # phần đã điều tra vẫn được lưu


def test_compile_unavailable_goes_to_review(client, llm, monkeypatch):
    from app.ai.rule_ai import CompileUnavailable

    async def down(_analysis):
        raise CompileUnavailable("429 và không có output đã lưu")

    monkeypatch.setattr(fraudops, "compile_rule", down)
    h = login(client)
    case = open_case(client, h, llm, compile_reply=None)
    case = client.get(f"/v1/cases/{case['case_id']}", headers=h).json()
    assert case["status"] == "NEEDS_REVIEW" and case["run"]["status"] == "DONE"
    assert case["proposal"]["action"] == "NONE" and "AI quá tải" in case["proposal"]["reason_vi"]
    failed = [s for s in case["run"]["steps"] if s["status"] == "FAILED"]
    assert [s["node"] for s in failed] == ["compile_rule"]


# ---------------------------------------------------------------- 6, 7, 9, 10, 13: quyền, công tắc, reset


def test_kill_switch(client, llm, monkeypatch):
    h = login(client)
    assert client.get("/v1/features").json() == {"agent_cases": True, "risk_assess": True}
    monkeypatch.setenv("RISK_ASSESS", "0")
    assert client.get("/v1/features").json() == {"agent_cases": True, "risk_assess": False}
    r = client.post("/v1/risk/assess", headers=h, json={**HUNG_TX, "context_text": None})
    assert r.status_code == 503
    monkeypatch.setenv("AGENT_CASES", "0")
    assert client.get("/v1/features").json() == {"agent_cases": False, "risk_assess": False}
    inc = report(client, h, llm, compile_reply=None)
    r = client.post("/v1/cases", headers=h, json={"incident_id": inc})
    assert r.status_code in (404, 503) and r.json()["error"]["code"] == "AGENT_DISABLED"
    assert client.get("/v1/cases", headers=h).status_code in (404, 503)


def test_other_workspace_cannot_read(client, llm):
    h1, h2 = login(client), login(client, "judge_02", "pw2")
    case = open_case(client, h1, llm)
    r = client.get(f"/v1/cases/{case['case_id']}", headers=h2)
    assert r.status_code == 404 and r.json()["error"]["code"] == "CASE_NOT_FOUND"
    assert client.get("/v1/cases", headers=h2).json() == []
    r = client.post(f"/v1/cases/{case['case_id']}/decision", headers=h2, json={"action": "REJECT"})
    assert r.status_code == 404
    assert client.get(f"/v1/cases/{case['case_id']}").status_code == 401           # FraudOps cần đăng nhập


def test_consent_required(client, llm):
    h = login(client)
    inc = report(client, h, llm, consent=False, compile_reply=None)
    r = client.post("/v1/cases", headers=h, json={"incident_id": inc})
    assert r.status_code == 403 and r.json()["error"]["code"] == "CONSENT_REQUIRED"
    with session() as s:
        assert s.exec(select(CaseRecord)).all() == []
    r = client.post("/v1/cases", headers=h, json={"incident_id": inc, "transaction_id": "TX-KHONGCO"})
    assert r.status_code == 403
    r = client.post("/v1/cases", headers=h, json={"incident_id": "INC-KHONGCO"})
    assert r.status_code == 404 and r.json()["error"]["code"] == "INCIDENT_NOT_FOUND"


def test_transaction_must_belong_to_workspace(client, llm):
    h = login(client)
    inc = report(client, h, llm, compile_reply=None)
    r = client.post("/v1/cases", headers=h, json={"incident_id": inc, "transaction_id": "TX-KHONGCO"})
    assert r.status_code == 404 and r.json()["error"]["code"] == "TRANSACTION_NOT_FOUND"


def test_reset_clears_cases(client, llm):
    h = login(client)
    case = open_case(client, h, llm)
    with session() as s:
        ws_id = s.get(CaseRecord, case["case_id"]).workspace_id
        reset_workspace(s, s.get(Workspace, ws_id))
    with session() as s:
        assert s.exec(select(CaseRecord).where(CaseRecord.workspace_id == ws_id)).all() == []
        assert s.exec(select(AgentRun).where(AgentRun.workspace_id == ws_id)).all() == []
    assert client.post("/v1/demo/reset", headers=h).status_code == 200


def test_duplicate_case_conflict(client, llm):
    h = login(client)
    case = open_case(client, h, llm)
    r = client.post("/v1/cases", headers=h, json={"incident_id": case["incident_id"]})
    assert r.status_code == 409 and r.json()["error"]["code"] == "CASE_EXISTS"
    assert case["case_id"] in r.json()["error"]["message_vi"]


# ---------------------------------------------------------------- 11: tuần tự


def test_runs_are_sequential(client, llm, monkeypatch):
    from app.ai.rule_ai import CompileUnavailable

    async def down(_analysis):
        await asyncio.sleep(0.2)
        raise CompileUnavailable("giả lập")

    monkeypatch.setattr(fraudops, "compile_rule", down)
    h = login(client)
    incs = [report(client, h, llm, compile_reply=None) for _ in range(2)]
    ids = []
    with session() as s:
        for inc_id in incs:
            inc = s.get(Incident, inc_id)
            case = CaseRecord(id=new_id("CASE"), workspace_id=inc.workspace_id, incident_id=inc.id,
                              source="USER_REPORT", status="INVESTIGATING")
            s.add(case)
            s.add(AgentRun(id=new_id("RUN"), workspace_id=inc.workspace_id, case_id=case.id))
            ids.append(case.id)
        s.commit()

    async def both():
        await asyncio.gather(run_case(ids[0]), run_case(ids[1]))

    asyncio.run(both())
    with session() as s:
        runs = [s.exec(select(AgentRun).where(AgentRun.case_id == i)).one() for i in ids]
    assert [r.status for r in runs] == ["DONE", "DONE"]
    second = runs[1]
    assert second.steps_json[0]["node"] == "queue"
    first_work = next(st for st in second.steps_json if st["node"] == "analyze")
    from datetime import datetime
    assert datetime.fromisoformat(first_work["at"]) >= runs[0].finished_at


# ---------------------------------------------------------------- Risk Assessment (B8)


def test_risk_no_signal_is_not_safe(client):
    h = login(client)
    r = client.post("/v1/risk/assess", headers=h, json={**HUNG_TX, "transfer_note": "chuyen tien"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["path"] == "NO_SIGNAL" and body["classification"] == "UNCERTAIN" and body["llm_calls"] == 0
    assert "Chưa đủ thông tin" in body["explanation_vi"] and body["case_id"] is None
    with session() as s:
        assert s.exec(select(RelayRuleRow)).all() == []


def test_risk_novel_calls_llm_once_and_masks_pii(client, llm):
    h = login(client)
    llm.responses.append(copy.deepcopy(HKD_ANALYSIS))
    r = client.post("/v1/risk/assess", headers=h, json={
        **HUNG_TX, "transfer_note": "phi ho so", "context_text": "Anh gọi số 0912345678 bảo em đóng phí ngay."})
    body = r.json()
    assert body["path"] == "NOVEL" and body["llm_calls"] == 1 and body["classification"] == "SUSPECTED_FRAUD"
    assert "0912345678" not in llm.prompts[0]
    assert body["case_id"]
    case = client.get(f"/v1/cases/{body['case_id']}", headers=h).json()
    assert case["source"] == "RISK_ASSESS" and case["run"]["status"] == "DONE"
    assert "0912345678" not in json.dumps(case, ensure_ascii=False)
    with session() as s:
        assert s.exec(select(RelayRuleRow)).all() == []       # không tạo luật, không đổi gateway


def test_risk_known_rule_after_approval(client, llm):
    h = login(client)
    case = open_case(client, h, llm)
    client.post(f"/v1/cases/{case['case_id']}/decision", headers=h,
                json={"action": "APPROVE", "stage": "ASK_ONLY", "apply_fix": True})
    n = len(llm.prompts)
    r = client.post("/v1/risk/assess", headers=h, json=HUNG_TX).json()
    assert r["path"] == "KNOWN_RULE" and r["matched_rule_id"] == case["proposal"]["rule_id"] and r["llm_calls"] == 0
    assert len(llm.prompts) == n                                # không gọi AI
    with session() as s:
        from app.models import Transaction
        assert s.exec(select(Transaction).where(Transaction.wallet_id == "W-HUNG")).all() == []   # không tạo giao dịch


def test_overview_counts(client, llm):
    h = login(client)
    open_case(client, h, llm)
    o = client.get("/v1/fraudops/overview", headers=h).json()
    assert o["cases_by_classification"] == {"SUSPECTED_FRAUD": 1} and o["runs_last_24h"] == 1
    assert o["llm_calls_last_24h"] == 1 and o["active_rules"] == 0


def test_demo_reset_seeds_labelled_cases_without_runs(client, llm):
    h = login(client)
    open_case(client, h, llm)
    assert client.post("/v1/demo/reset", headers=h).status_code == 200
    cases = client.get("/v1/cases", headers=h).json()
    assert cases and all(c["is_seed"] and c["source"] == "SEED" for c in cases)
    assert {c["classification"] for c in cases} == {"LIKELY_LEGIT", "UNCERTAIN"}
    detail = client.get(f"/v1/cases/{cases[0]['case_id']}", headers=h).json()
    assert detail["run"] is None and detail["explanation_vi"].startswith("Dữ liệu mô phỏng")
    with session() as s:
        assert s.exec(select(AgentRun)).all() == []
    r = client.post(f"/v1/cases/{cases[0]['case_id']}/decision", headers=h, json={"action": "REJECT"})
    assert r.status_code == 200 and r.json()["status"] == "REJECTED"
