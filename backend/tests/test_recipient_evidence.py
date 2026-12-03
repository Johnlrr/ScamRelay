"""Hai hướng §4: bằng chứng tài khoản nhận; không thay ngưỡng, không dùng dữ liệu held-out."""

from datetime import timedelta

import pytest
from sqlmodel import Session

from app import config, db
from app.ai.llm_client import LLMRateLimited
from app.models import RelayRuleRow, Transaction, utcnow
from tests._fixtures import HKD_ANALYSIS
from tests.test_inflow import SCAM_ACC, answer, balance, hung_admits, transfer
from tests.test_invariants_api import HUNG_NOTE, LAN_CHAT, live_rule, login, make_client, option_id


@pytest.fixture(autouse=True)
def enhanced_evidence(monkeypatch):
    monkeypatch.setattr(config, "INFLOW_RECIPIENT_EVIDENCE", True)


def report_hung(c, h):
    response = c.post("/v1/incidents/analyze", headers=h, json={
        "text": LAN_CHAT, "protect_wallet_id": "W-HUNG", "consent_handoff": True})
    assert response.status_code == 200, response.text
    return response.json()["incident_id"]


def approve_report(c, h, incident_id):
    response = c.post("/v1/fraudops/rules/compile", headers=h, json={"incident_id": incident_id})
    assert response.status_code == 200, response.text
    rid = response.json()["rule_id"]
    regression = c.post(f"/v1/fraudops/rules/{rid}/regression-test", headers=h)
    assert regression.status_code == 200, regression.text
    approved = c.post(f"/v1/fraudops/rules/{rid}/approve", headers=h, json={
        "stage": "ASK_ONLY", "ttl_hours": 24, "override_reason": "Test cơ chế: chấp nhận khớp nhầm đã biết"})
    assert approved.status_code == 200, approved.text
    return rid


def age_transaction(tx_id):
    with Session(db.get_engine()) as s:
        tx = s.get(Transaction, tx_id)
        tx.created_at = utcnow() - timedelta(hours=config.INFLOW_WINDOW_HOURS + 1)
        s.add(tx)
        s.commit()


def test_benign_answer_retains_match_evidence_for_next_blank_note(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        first = transfer(c, h, "W-HUNG", SCAM_ACC, HUNG_NOTE)
        submitted = answer(c, h, first, option_id(c, h, rid, "BENIGN"))
        assert submitted["decision"] == "ALLOW_WITH_WARNING"
        assert "RULE_MATCH" in submitted["reason_codes"], "Phải giữ nguồn phát câu hỏi sau khi trả lời"
        before = balance(c, h, "W-THU")
        second = transfer(c, h, "W-THU", SCAM_ACC)
        assert second["status"] == "CHALLENGE_JIT" and second["matched_rule_id"] == rid
        assert "INFLOW_CONVERGENCE" in second["reason_codes"]
        assert balance(c, h, "W-THU") == before


def test_unanswered_rule_question_also_counts_as_recipient_evidence(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        first = transfer(c, h, "W-HUNG", SCAM_ACC, HUNG_NOTE)
        assert first["status"] == "CHALLENGE_JIT"
        second = transfer(c, h, "W-THU", SCAM_ACC)
        assert second["status"] == "CHALLENGE_JIT" and second["matched_rule_id"] == rid


def test_legacy_answered_match_recovers_issuance_source_from_audit(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        first = transfer(c, h, "W-HUNG", SCAM_ACC, HUNG_NOTE)
        answer(c, h, first, option_id(c, h, rid, "BENIGN"))
        # Dạng dữ liệu trước nâng cấp: submit chưa giữ lại RULE_MATCH, audit CHALLENGE_ISSUED vẫn còn.
        with Session(db.get_engine()) as s:
            tx = s.get(Transaction, first["tx_id"])
            tx.reason_codes = [reason for reason in tx.reason_codes if reason != "RULE_MATCH"]
            s.add(tx)
            s.commit()
        second = transfer(c, h, "W-THU", SCAM_ACC)
        assert second["status"] == "CHALLENGE_JIT" and second["matched_rule_id"] == rid


def test_later_manipulation_report_links_prior_transfer_without_retroactive_debit(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS) as c:
        h = login(c)
        first = transfer(c, h, "W-HUNG", SCAM_ACC)
        assert first["status"] == "FINAL" and first["decision"] == "ALLOW"
        paid_balance = balance(c, h, "W-HUNG")
        report_hung(c, h)
        before = balance(c, h, "W-THU")
        second = transfer(c, h, "W-THU", SCAM_ACC)
        assert second["status"] == "FINAL" and second["decision"] == "HOLD_15M"
        assert "INFLOW_CONVERGENCE_NO_RULE" in second["reason_codes"]
        assert balance(c, h, "W-THU") == before
        assert balance(c, h, "W-HUNG") == paid_balance


def test_later_report_uses_its_own_approved_rule_question(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        transfer(c, h, "W-HUNG", SCAM_ACC)
        incident_id = report_hung(c, h)
        rid = approve_report(c, h, incident_id)
        second = transfer(c, h, "W-THU", SCAM_ACC)
        assert second["status"] == "CHALLENGE_JIT" and second["matched_rule_id"] == rid
        approved = c.get(f"/v1/fraudops/rules/{rid}", headers=h).json()["rule"]
        assert second["challenge"]["question_vi"] == approved["jit_purpose_question"]["question_vi"]
        assert second["challenge"]["context_notice_vi"] == config.INFLOW_NOTICE_VI
        assert LAN_CHAT not in second["challenge"]["context_notice_vi"]
        assert answer(c, h, second, option_id(c, h, rid, "BENIGN"))["decision"] == "ALLOW_WITH_WARNING"


@pytest.mark.parametrize("via_report", [False, True])
def test_new_evidence_flag_off_restores_legacy_behavior(tmp_path, monkeypatch, via_report):
    monkeypatch.setattr(config, "INFLOW_RECIPIENT_EVIDENCE", False)
    responses = (HKD_ANALYSIS,) if via_report else (HKD_ANALYSIS, LLMRateLimited("429"))
    with make_client(tmp_path, monkeypatch, *responses) as c:
        h = login(c)
        if via_report:
            transfer(c, h, "W-HUNG", SCAM_ACC)
            report_hung(c, h)
        else:
            rid = live_rule(c, h)
            first = transfer(c, h, "W-HUNG", SCAM_ACC, HUNG_NOTE)
            answer(c, h, first, option_id(c, h, rid, "BENIGN"))
        second = transfer(c, h, "W-THU", SCAM_ACC)
        assert second["status"] == "FINAL" and not any("INFLOW" in r for r in second["reason_codes"])


def test_new_evidence_flag_off_keeps_existing_self_admission_evidence(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "INFLOW_RECIPIENT_EVIDENCE", False)
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        hung_admits(c, h, rid)
        assert transfer(c, h, "W-THU", SCAM_ACC)["status"] == "CHALLENGE_JIT"


@pytest.mark.parametrize("answered", [False, True])
def test_inflow_questions_do_not_automatically_feed_their_own_signal(tmp_path, monkeypatch, answered):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        first = transfer(c, h, "W-HUNG", SCAM_ACC, HUNG_NOTE)
        second = transfer(c, h, "W-THU", SCAM_ACC)
        assert second["status"] == "CHALLENGE_JIT" and "INFLOW_CONVERGENCE" in second["reason_codes"]
        if answered:
            answer(c, h, second, option_id(c, h, rid, "BENIGN"))
            with Session(db.get_engine()) as s:
                tx = s.get(Transaction, second["tx_id"])
                tx.reason_codes = [reason for reason in tx.reason_codes if reason != "INFLOW_CONVERGENCE"]
                s.add(tx)
                s.commit()
        age_transaction(first["tx_id"])
        third = transfer(c, h, "W-LAN", SCAM_ACC)
        assert third["status"] == "FINAL" and not any("INFLOW" in r for r in third["reason_codes"])


def test_match_evidence_is_not_a_self_admission_exception(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        live_rule(c, h)
        transfer(c, h, "W-HUNG", SCAM_ACC, HUNG_NOTE)
        again = transfer(c, h, "W-HUNG", SCAM_ACC)
        assert again["status"] == "FINAL" and not any("INFLOW" in r for r in again["reason_codes"])


@pytest.mark.parametrize("recipient", ["ACC-SUPPLIER", "ACC-EVN"])
def test_later_report_does_not_affect_trusted_recipients(tmp_path, monkeypatch, recipient):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS) as c:
        h = login(c)
        transfer(c, h, "W-HUNG", recipient)
        report_hung(c, h)
        second = transfer(c, h, "W-THU", recipient)
        assert second["status"] == "FINAL" and second["decision"] == "ALLOW"
        assert not any("INFLOW" in r for r in second["reason_codes"])


@pytest.mark.parametrize("via_report", [False, True])
def test_extended_evidence_still_expires_with_original_window(tmp_path, monkeypatch, via_report):
    responses = (HKD_ANALYSIS,) if via_report else (HKD_ANALYSIS, LLMRateLimited("429"))
    with make_client(tmp_path, monkeypatch, *responses) as c:
        h = login(c)
        if via_report:
            first = transfer(c, h, "W-HUNG", SCAM_ACC)
            report_hung(c, h)
        else:
            live_rule(c, h)
            first = transfer(c, h, "W-HUNG", SCAM_ACC, HUNG_NOTE)
        age_transaction(first["tx_id"])
        second = transfer(c, h, "W-THU", SCAM_ACC)
        assert second["status"] == "FINAL" and not any("INFLOW" in r for r in second["reason_codes"])


@pytest.mark.parametrize("expired", [False, True])
def test_report_link_never_uses_rolled_back_or_expired_rule(tmp_path, monkeypatch, expired):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        transfer(c, h, "W-HUNG", SCAM_ACC)
        rid = approve_report(c, h, report_hung(c, h))
        if expired:
            with Session(db.get_engine()) as s:
                row = s.get(RelayRuleRow, rid)
                row.expires_at = utcnow() - timedelta(seconds=1)
                s.add(row)
                s.commit()
        else:
            assert c.post(f"/v1/fraudops/rules/{rid}/rollback", headers=h).status_code == 200
        second = transfer(c, h, "W-THU", SCAM_ACC)
        assert second["status"] == "FINAL" and second["matched_rule_id"] is None
        assert second["decision"] == "HOLD_15M"


def test_recipient_evidence_is_workspace_scoped(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        live_rule(c, h)
        transfer(c, h, "W-HUNG", SCAM_ACC, HUNG_NOTE)
        monkeypatch.setattr(config, "JUDGE_ACCOUNTS", "judge_01:pw1,judge_02:pw2")
        session = c.post("/v1/auth/login", json={"username": "judge_02", "password": "pw2"}).json()
        other = {"Authorization": "Bearer " + session["access_token"]}
        second = transfer(c, other, "W-THU", SCAM_ACC)
        assert second["status"] == "FINAL" and not any("INFLOW" in r for r in second["reason_codes"])
