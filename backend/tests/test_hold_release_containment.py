"""Hotfix 02/12: HOLD_15M hết hạn phải đọc lại khoanh vùng (INV-10), giống gateway.

Trước đây `release_holds` chỉ xét `compromise_locked`: người thân bật khoanh vùng MANIPULATION trong 15 phút giữ
thì tiền vẫn đi tới người lạ khi hết giờ. Giờ khoản đó được nâng lên HOLD_UNTIL_VERIFIED, không trừ tiền.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app import config, db
from app.ai import llm_client
from app.ai.llm_client import LLMRateLimited
from app.core import gateway as core_gateway
from app.models import Transaction
from tests._fixtures import HKD_ANALYSIS, FakeLLM
from tests.test_api_flow import HUNG_TX, LAN_CHAT, balance, build_live_rule, login, tactic_option


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.setattr(config, "JUDGE_ACCOUNTS", "judge_01:pw1")
    db.set_engine(db.make_engine(f"sqlite:///{tmp_path / 't.db'}"))
    core_gateway.clear_anchor_cache()
    # analyze cô Lan → compile (429 → output đã lưu) → analyze bảo vệ ví chú Hùng
    llm_client.set_llm(FakeLLM(HKD_ANALYSIS, LLMRateLimited("429"), HKD_ANALYSIS))
    from app.main import app

    with TestClient(app) as c:
        yield c
    llm_client.set_llm(None)
    core_gateway.clear_anchor_cache()


def _held_hung_tx(c, h) -> str:
    _, rid = build_live_rule(c, h)
    r = c.post("/v1/gateway/evaluate-transfer", headers=h, json=HUNG_TX).json()
    sub = c.post("/v1/gateway/submit-challenge", headers=h, json={
        "challenge_id": r["challenge"]["challenge_id"], "option_id": tactic_option(c, h, rid, "UNCLEAR")}).json()
    assert sub["decision"] == "HOLD_15M"
    return sub["tx_id"]


def test_manipulation_containment_during_hold_blocks_release(client):
    h = login(client)
    tx_id = _held_hung_tx(client, h)
    before = balance(client, h, "W-HUNG")["balance_vnd"]
    # người thân bật khoanh vùng MANIPULATION cho ví chú Hùng trong lúc khoản đang bị giữ
    r = client.post("/v1/incidents/analyze", headers=h, json={
        "text": LAN_CHAT, "is_proxy": True, "protect_wallet_id": "W-HUNG"}).json()
    assert r["protective_hold"]["mode"] == "MANIPULATION"

    assert client.post("/v1/demo/fast-forward-holds", headers=h).json()["released"] == 0
    assert balance(client, h, "W-HUNG")["balance_vnd"] == before          # 0 đ rời ví
    with Session(db.get_engine()) as s:
        tx = s.get(Transaction, tx_id)
        assert tx.status == "HELD" and tx.decision == "HOLD_UNTIL_VERIFIED" and tx.release_at is None
        assert "CONTAINMENT_MANIPULATION" in tx.reason_codes
    # chạy lại không giải phóng và không thêm mã lý do lặp
    assert client.post("/v1/demo/fast-forward-holds", headers=h).json()["released"] == 0
    with Session(db.get_engine()) as s:
        assert s.get(Transaction, tx_id).reason_codes.count("CONTAINMENT_MANIPULATION") == 1


def test_hold_without_containment_still_releases(client):
    h = login(client)
    _held_hung_tx(client, h)
    before = balance(client, h, "W-HUNG")["balance_vnd"]
    assert client.post("/v1/demo/fast-forward-holds", headers=h).json()["released"] == 1
    assert balance(client, h, "W-HUNG")["balance_vnd"] == before - HUNG_TX["amount_vnd"]
