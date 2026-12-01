"""A3: dòng tiền hội tụ phía người nhận (SPEC §7.3b, INV-18 … INV-22).

Kịch bản demo: chú Hùng tự chọn mục đích khớp thủ đoạn khi chuyển tới ACC-OLD-7731 (bị dừng). Sau đó chị Thu chuyển
tới cùng tài khoản với nội dung TRỐNG: luật nội dung không khớp, nhưng vẫn bị hỏi câu của luật đó.
"""

from app import config
from app.ai.llm_client import LLMRateLimited
from tests._fixtures import HKD_ANALYSIS
from tests.test_invariants_api import HUNG_NOTE, LAN_CHAT, live_rule, login, make_client, option_id

SCAM_ACC = "ACC-OLD-7731"


def transfer(c, h, wallet: str, to: str, note: str = "", amount: int = 900_000) -> dict:
    r = c.post("/v1/gateway/evaluate-transfer", headers=h,
               json={"wallet_id": wallet, "to_account_id": to, "amount_vnd": amount, "transfer_note": note})
    assert r.status_code == 200, r.text
    return r.json()


def answer(c, h, ev: dict, option: str) -> dict:
    r = c.post("/v1/gateway/submit-challenge", headers=h,
               json={"challenge_id": ev["challenge"]["challenge_id"], "option_id": option})
    assert r.status_code == 200, r.text
    return r.json()


def hung_admits(c, h, rid: str, to: str = SCAM_ACC) -> None:
    """Chú Hùng bị hỏi theo nội dung và tự chọn phương án khớp thủ đoạn → bằng chứng E1 cho tài khoản `to`."""
    ev = transfer(c, h, "W-HUNG", to, HUNG_NOTE, 1_200_000)
    assert ev["status"] == "CHALLENGE_JIT" and "RULE_MATCH" in ev["reason_codes"], ev
    assert answer(c, h, ev, option_id(c, h, rid, "TACTIC_MATCH"))["decision"] == "STOP_AND_EXPLAIN"


def _sub(tmp_path, name: str):
    d = tmp_path / name
    d.mkdir()
    return d


def balance(c, h, wallet: str) -> int:
    return next(w for w in c.get("/v1/wallets", headers=h).json()["wallets"] if w["id"] == wallet)["balance_vnd"]


def test_blank_note_to_converging_account_is_asked(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        before = transfer(c, h, "W-LAN", SCAM_ACC, "", 300_000)           # chưa có bằng chứng: không bị hỏi
        assert before["status"] == "FINAL" and not any("INFLOW" in r for r in before["reason_codes"])
        hung_admits(c, h, rid)
        ev = transfer(c, h, "W-THU", "ACC-OLD-5520", "")                   # tài khoản khác: không liên quan
        assert ev["status"] == "FINAL" and not any("INFLOW" in r for r in ev["reason_codes"])

        thu = balance(c, h, "W-THU")
        ev = transfer(c, h, "W-THU", SCAM_ACC, "")
        assert ev["status"] == "CHALLENGE_JIT", ev
        assert ev["matched_rule_id"] == rid and "INFLOW_CONVERGENCE" in ev["reason_codes"]
        assert ev["challenge"]["context_notice_vi"] == config.INFLOW_NOTICE_VI
        sub = answer(c, h, ev, option_id(c, h, rid, "TACTIC_MATCH"))
        assert sub["decision"] == "STOP_AND_EXPLAIN" and sub["tactic_alert_vi"]
        assert balance(c, h, "W-THU") == thu                                # 0đ rời ví
        stats = c.get(f"/v1/fraudops/rules/{rid}/stats", headers=h).json()
        assert stats


def test_inv18_known_recipient_and_biller_unaffected(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        hung_admits(c, h, rid, to="ACC-SUPPLIER")              # bằng chứng tới tài khoản mà chị Thu quen
        transfer(c, h, "W-LAN", "ACC-SUPPLIER", "")             # thêm một người gửi lần đầu: đủ ngưỡng 2 người
        ev = transfer(c, h, "W-THU", "ACC-SUPPLIER", "")
        assert ev["status"] == "FINAL" and ev["decision"] == "ALLOW", ev
        assert not any("INFLOW" in r for r in ev["reason_codes"])
        ev = transfer(c, h, "W-THU", "ACC-EVN", "")
        assert ev["status"] == "FINAL" and not any("INFLOW" in r for r in ev["reason_codes"])


def test_inv19_inflow_never_blocks_by_itself(tmp_path, monkeypatch):
    """Có luật: chỉ hỏi, câu trả lời lành vẫn đi qua StagePolicy (không BLOCK, không HOLD_UNTIL_VERIFIED).
    Không có luật (chỉ có nạn nhân đang được khoanh vùng): chỉ HOLD_15M."""
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        hung_admits(c, h, rid)
        ev = transfer(c, h, "W-THU", SCAM_ACC, "")
        sub = answer(c, h, ev, option_id(c, h, rid, "BENIGN"))
        assert sub["decision"] not in ("BLOCK", "HOLD_UNTIL_VERIFIED")

    with make_client(_sub(tmp_path, "e2"), monkeypatch, HKD_ANALYSIS) as c:
        h = login(c)
        c.post("/v1/incidents/analyze", headers=h, json={
            "text": LAN_CHAT, "is_proxy": True, "protect_wallet_id": "W-LAN", "consent_handoff": True})
        lan = transfer(c, h, "W-LAN", "ACC-NEW-02", "", 1_800_000)        # ví đang được khoanh vùng → bị giữ
        assert "CONTAINMENT_MANIPULATION" in lan["reason_codes"]
        ev = transfer(c, h, "W-THU", "ACC-NEW-02", "")
        assert ev["status"] == "FINAL" and ev["decision"] == "HOLD_15M", ev
        assert "INFLOW_CONVERGENCE_NO_RULE" in ev["reason_codes"]


def test_inv20_signal_expires_with_window(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        hung_admits(c, h, rid)
        monkeypatch.setattr(config, "INFLOW_WINDOW_HOURS", 0.0)            # bằng chứng đã nằm ngoài cửa sổ
        ev = transfer(c, h, "W-THU", SCAM_ACC, "")
        assert ev["status"] == "FINAL" and not any("INFLOW" in r for r in ev["reason_codes"])
        monkeypatch.setattr(config, "INFLOW_WINDOW_HOURS", 6.0)
        monkeypatch.setattr(config, "INFLOW_SIGNAL", False)                 # công tắc tắt nhanh
        ev = transfer(c, h, "W-LAN", SCAM_ACC, "")
        assert not any("INFLOW" in r for r in ev["reason_codes"])


def test_inv21_rolled_back_rule_no_longer_asks(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        hung_admits(c, h, rid)
        assert c.post(f"/v1/fraudops/rules/{rid}/rollback", headers=h).status_code == 200
        ev = transfer(c, h, "W-THU", SCAM_ACC, "")
        assert ev["status"] == "FINAL" and ev["challenge"] is None and ev["matched_rule_id"] is None
        assert ev["decision"] == "HOLD_15M" and "INFLOW_CONVERGENCE_NO_RULE" in ev["reason_codes"]


def test_inv22_needs_distinct_first_time_senders(tmp_path, monkeypatch):
    """Đếm theo ví khác nhau: chú Hùng gửi lại nhiều lần vẫn chỉ tính 1. Không có bằng chứng thì không kích hoạt."""
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        live_rule(c, h)
        transfer(c, h, "W-HUNG", "ACC-OLD-5520", "")                       # có người gửi lần đầu, không có bằng chứng
        ev = transfer(c, h, "W-THU", "ACC-OLD-5520", "")
        assert ev["status"] == "FINAL" and not any("INFLOW" in r for r in ev["reason_codes"])

    with make_client(_sub(tmp_path, "b"), monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        rid = live_rule(c, h)
        monkeypatch.setattr(config, "INFLOW_MIN_FIRST_TIME_SENDERS", 3)
        hung_admits(c, h, rid)
        again = transfer(c, h, "W-HUNG", SCAM_ACC, "")                     # chính người đã thừa nhận: vẫn bị hỏi
        assert again["status"] == "CHALLENGE_JIT" and "INFLOW_CONVERGENCE" in again["reason_codes"]
        ev = transfer(c, h, "W-THU", SCAM_ACC, "")                         # {Hùng, Thu} = 2 < 3
        assert ev["status"] == "FINAL" and not any("INFLOW" in r for r in ev["reason_codes"])
