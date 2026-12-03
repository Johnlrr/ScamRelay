"""Hai hướng §4: phản chiếu giao dịch và lựa chọn tự nhận đang được hướng dẫn. Chỉ dữ liệu tổng hợp."""

import pytest

from app import config
from app.ai.llm_client import LLMRateLimited
from tests._fixtures import HKD_ANALYSIS
from tests.test_inflow import SCAM_ACC, answer, balance, hung_admits, transfer
from tests.test_invariants_api import HUNG_NOTE, LAN_CHAT, live_rule, login, make_client

COACHED_LABEL = "Có người đang hướng dẫn tôi chuyển khoản này"


@pytest.fixture(autouse=True)
def coached_enabled(monkeypatch):
    monkeypatch.setattr(config, "COACHED_CHALLENGE", True, raising=False)


def coached_option(ev):
    options = [o for o in ev["challenge"]["options"] if o["label_vi"] == COACHED_LABEL]
    assert len(options) == 1, "Cần một lựa chọn tự nhận đang được hướng dẫn"
    return options[0]["id"]


def test_rule_match_reflects_exact_own_note_without_other_report(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        live_rule(c, h)
        note = "  " + HUNG_NOTE + "  "
        ev = transfer(c, h, "W-HUNG", SCAM_ACC, note)
        assert ev["status"] == "CHALLENGE_JIT"
        notice = ev["challenge"]["context_notice_vi"]
        assert notice and note in notice and "báo cáo" in notice
        assert LAN_CHAT not in notice


def test_coached_choice_uses_stage_policy_no_debit_and_no_outcome_leak(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        original = c.get(f"/v1/fraudops/rules/{rid}", headers=h).json()["rule"]
        before = balance(c, h, "W-HUNG")
        ev = transfer(c, h, "W-HUNG", SCAM_ACC, HUNG_NOTE)
        assert len(ev["challenge"]["options"]) == 5
        assert all(set(o) == {"id", "label_vi"} for o in ev["challenge"]["options"])
        result = answer(c, h, ev, coached_option(ev))
        assert result["decision"] == "STOP_AND_EXPLAIN"
        assert "ANSWER_TACTIC_MATCH" in result["reason_codes"]
        assert balance(c, h, "W-HUNG") == before
        assert result["tactic_alert_vi"] and result["official_channels"]
        assert c.get(f"/v1/fraudops/rules/{rid}", headers=h).json()["rule"] == original


def test_coached_flag_off_restores_original_question(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "COACHED_CHALLENGE", False)
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        approved = c.get(f"/v1/fraudops/rules/{rid}", headers=h).json()["rule"]["jit_purpose_question"]
        ev = transfer(c, h, "W-HUNG", SCAM_ACC, HUNG_NOTE)
        assert ev["challenge"]["context_notice_vi"] is None
        assert ev["challenge"]["options"] == [{"id": o["id"], "label_vi": o["label_vi"]} for o in approved["options"]]


def test_extra_choice_ids_are_unique_and_unclear_stays_last(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        unclear = c.get(f"/v1/fraudops/rules/{rid}", headers=h).json()["rule"]["jit_purpose_question"]["options"][-1]
        first = transfer(c, h, "W-HUNG", SCAM_ACC, HUNG_NOTE)
        second = transfer(c, h, "W-THU", SCAM_ACC, HUNG_NOTE)
        assert coached_option(first) != coached_option(second)
        for ev in (first, second):
            ids = [o["id"] for o in ev["challenge"]["options"]]
            assert len(ids) == len(set(ids)) == 5
            assert ids[-1] == unclear["id"]


def test_inflow_question_does_not_echo_another_senders_note(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        hung_admits(c, h, rid)
        ev = transfer(c, h, "W-THU", SCAM_ACC)
        assert ev["status"] == "CHALLENGE_JIT"
        assert ev["challenge"]["context_notice_vi"] == config.INFLOW_NOTICE_VI
        assert HUNG_NOTE not in ev["challenge"]["context_notice_vi"]
        assert answer(c, h, ev, coached_option(ev))["decision"] == "STOP_AND_EXPLAIN"


def test_coached_choice_respects_enforcement_stage(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429"), HKD_ANALYSIS) as c:
        h = login(c)
        rid = live_rule(c, h)
        report = c.post("/v1/incidents/analyze", headers=h, json={
            "text": LAN_CHAT, "protect_wallet_id": "W-LAN", "consent_handoff": True})
        assert report.status_code == 200, report.text
        approved = c.post(f"/v1/fraudops/rules/{rid}/approve", headers=h, json={
            "stage": "ENFORCE_HOLD", "ttl_hours": 24, "override_reason": "Test cơ chế: chấp nhận khớp nhầm đã biết"})
        assert approved.status_code == 200, approved.text
        before = balance(c, h, "W-HUNG")
        ev = transfer(c, h, "W-HUNG", SCAM_ACC, HUNG_NOTE)
        result = answer(c, h, ev, coached_option(ev))
        assert result["decision"] == "HOLD_UNTIL_VERIFIED"
        assert balance(c, h, "W-HUNG") == before
