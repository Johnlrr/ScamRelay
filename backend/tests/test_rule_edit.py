"""A2: cụm loại trừ theo người nhận (INV-17) và đề xuất cách sửa luật đã kiểm thử sẵn (SPEC §7.2d)."""

import copy

import numpy as np

from app.core.assembler import assemble_rule
from app.core.layer1 import layer1_explain, semantic_phrases
from app.core.preprocess import norm_match
from app.core.rule_edit import add_exclusions, exclusion_for, scope_exclusions
from app.core.validator import validate_llm_output
from app.schemas.rule import AnchorSet, RelayRuleDraft
from tests._fixtures import HKD_ANALYSIS, draft_dict, make_tx
from tests.test_invariants_api import LAN_CHAT, login, make_client
from app.ai.llm_client import LLMRateLimited

NEAR = np.array([0, 0.95, 0, 0, 0, 0, 0, 0.3], dtype=np.float32)
NEAR /= np.linalg.norm(NEAR)                    # cos ≈ 0.95 với anchor thứ 2


def _rule(draft: dict):
    v = validate_llm_output(draft)
    assert v.ok, v.errors
    return assemble_rule(v.sanitized_draft, rule_id="RL-1", version=1, source_incident_id="I", ttl_hours=24,
                         threshold=0.8)


def _anchors(rule):
    p = semantic_phrases(rule)
    return AnchorSet(phrases=p, vectors=np.eye(len(p), 8, dtype=np.float32))


def _draft_with_scoped(scoped: list[str]) -> dict:
    d = draft_dict()
    d["conditions"][1] = {"field": "transfer_note", "op": "NOT_CONTAINS_ANY",
                          "value_str_list": ["thue nha", "thue mat bang", *scoped], "known_recipient_only": scoped}
    return d


# ---------------------------------------------------------------- INV-17: loại trừ theo người nhận


def test_scoped_exclusion_only_for_known_recipient():
    """Cụm chuyên viên thêm ("dich vu ke toan") bỏ qua khoản trả cho người nhận quen, nhưng kẻ gian chèn cụm đó
    vào nội dung chuyển tới tài khoản mới vẫn bị khớp."""
    rule = _rule(_draft_with_scoped(["dich vu ke toan"]))
    a = _anchors(rule)
    note = "phi dich vu ke toan cap nhat thue HKD"
    assert layer1_explain(rule, make_tx(note, recipient_is_new=True), a, note_vec=NEAR).matched
    assert not layer1_explain(rule, make_tx(note, recipient_is_new=False), a, note_vec=NEAR).matched
    # cụm do LLM sinh vẫn áp cho mọi người nhận
    rent = "tien thue nha thang 12"
    assert not layer1_explain(rule, make_tx(rent, recipient_is_new=True), a, note_vec=NEAR).matched


def test_validator_rejects_misplaced_scope():
    d = draft_dict()
    d["conditions"][0]["known_recipient_only"] = ["dong phi"]
    assert any("known_recipient_only" in e for e in validate_llm_output(d).errors)
    d = draft_dict()
    d["conditions"][1]["known_recipient_only"] = ["khong co trong danh sach"]
    assert any("known_recipient_only" in e for e in validate_llm_output(d).errors)


def test_scope_recomputed_from_previous_version():
    """Client không tự đặt được phạm vi: cụm có từ bản trước giữ áp chung, cụm mới luôn chỉ áp với người quen."""
    prev = RelayRuleDraft.model_validate(draft_dict())
    sent = _draft_with_scoped([])
    sent["conditions"][1]["value_str_list"].append("dich vu ke toan")
    sent["conditions"][1]["known_recipient_only"] = None             # client cố bỏ phạm vi
    new = scope_exclusions(RelayRuleDraft.model_validate(sent), prev)
    assert new.conditions[1].known_recipient_only == ["dich vu ke toan"]
    forged = copy.deepcopy(sent)
    forged["conditions"][1]["known_recipient_only"] = ["thue nha", "dich vu ke toan"]   # client cố thu hẹp cụm cũ
    new = scope_exclusions(RelayRuleDraft.model_validate(forged), prev)
    assert new.conditions[1].known_recipient_only == ["dich vu ke toan"]


def test_exclusion_picker_keeps_term_and_skips_anchor_words():
    assert exclusion_for("phí dịch vụ kế toán hộ kinh doanh", ["phi xac minh ho kinh doanh"], []) == "dich vu ke toan"
    assert exclusion_for("phi xac minh ho kinh doanh", ["phi xac minh ho kinh doanh"], []) is None
    d, added = add_exclusions(RelayRuleDraft.model_validate(draft_dict()), ["phí dịch vụ kế toán hộ kinh doanh"])
    assert added == ["dich vu ke toan"] and "dich vu ke toan" in d.conditions[1].value_str_list


# ---------------------------------------------------------------- API: đề xuất → chọn → kiểm thử → duyệt


def test_fix_suggestions_flow(tmp_path, monkeypatch):
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        inc = c.post("/v1/incidents/analyze", headers=h, json={"text": LAN_CHAT, "consent_handoff": True}).json()
        rule = c.post("/v1/fraudops/rules/compile", headers=h, json={"incident_id": inc["incident_id"]}).json()
        rid = rule["rule_id"]
        assert all(x.get("known_recipient_only") is None for x in rule["draft"]["conditions"])   # bản LLM: áp chung

        r = c.post(f"/v1/fraudops/rules/{rid}/fix-suggestions", headers=h)
        assert r.status_code == 409 and r.json()["error"]["code"] == "REGRESSION_REQUIRED"
        reg = c.post(f"/v1/fraudops/rules/{rid}/regression-test", headers=h).json()
        assert reg["benign_flagged"] >= 1

        out = c.post(f"/v1/fraudops/rules/{rid}/fix-suggestions", headers=h).json()
        sug = out["suggestions"]
        assert 1 <= len(sug) <= 3 and sug[0]["recommended"] and not any(x["recommended"] for x in sug[1:])
        best = sug[0]
        assert best["kind"] == "ADD_EXCLUSIONS" and best["regression"]["benign_flagged"] == 0
        assert best["regression"]["rule_version"] == 2
        # không ghi DB: luật vẫn ở version 1, regression cũ còn nguyên
        view = c.get(f"/v1/fraudops/rules/{rid}", headers=h).json()
        assert view["version"] == 1 and view["regression"]["benign_flagged"] == reg["benign_flagged"]

        # chuyên viên chọn phương án → PUT draft → chạy lại kiểm thử khớp đúng số xem trước
        edited = c.put(f"/v1/fraudops/rules/{rid}/draft", headers=h, json=best["draft"]).json()
        excl = next(x for x in edited["draft"]["conditions"] if x["op"] == "NOT_CONTAINS_ANY")
        assert excl["known_recipient_only"] == best["added_exclusions"]
        reg2 = c.post(f"/v1/fraudops/rules/{rid}/regression-test", headers=h).json()
        for k in ("benign_flagged", "benign_checked", "variants_triggered", "variants_checked"):
            assert reg2[k] == best["regression"][k], k
        assert c.post(f"/v1/fraudops/rules/{rid}/fix-suggestions", headers=h).json()["suggestions"] == []
        assert c.post(f"/v1/fraudops/rules/{rid}/approve", headers=h,
                      json={"stage": "ASK_ONLY"}).status_code == 200
        r = c.post(f"/v1/fraudops/rules/{rid}/fix-suggestions", headers=h)
        assert r.status_code == 409 and r.json()["error"]["code"] == "RULE_NOT_EDITABLE"


def test_scoped_exclusion_end_to_end(tmp_path, monkeypatch):
    """Sau khi chuyên viên thêm cụm loại trừ, giao dịch chứa cụm đó tới tài khoản MỚI vẫn bị hỏi; tới người quen
    (đã từng nhận tiền) thì không."""
    with make_client(tmp_path, monkeypatch, HKD_ANALYSIS, LLMRateLimited("429")) as c:
        h = login(c)
        inc = c.post("/v1/incidents/analyze", headers=h, json={"text": LAN_CHAT, "consent_handoff": True}).json()
        rid = c.post("/v1/fraudops/rules/compile", headers=h, json={"incident_id": inc["incident_id"]}).json()["rule_id"]
        c.post(f"/v1/fraudops/rules/{rid}/regression-test", headers=h)
        best = c.post(f"/v1/fraudops/rules/{rid}/fix-suggestions", headers=h).json()["suggestions"][0]
        phrase = best["added_exclusions"][0]
        c.put(f"/v1/fraudops/rules/{rid}/draft", headers=h, json=best["draft"])
        c.post(f"/v1/fraudops/rules/{rid}/regression-test", headers=h)
        assert c.post(f"/v1/fraudops/rules/{rid}/approve", headers=h, json={"stage": "ASK_ONLY"}).status_code == 200

        anchor = next(x for x in best["draft"]["conditions"] if x["op"] == "SEMANTIC_MATCH")["anchor_phrases"][0]
        note = f"{norm_match(anchor)} {phrase}"
        r = c.post("/v1/gateway/evaluate-transfer", headers=h, json={
            "wallet_id": "W-HUNG", "to_account_id": "ACC-OLD-5520", "amount_vnd": 1_200_000, "transfer_note": note}).json()
        assert r["status"] == "CHALLENGE_JIT", r                       # người nhận mới: cụm loại trừ không áp
        r = c.post("/v1/gateway/evaluate-transfer", headers=h, json={
            "wallet_id": "W-HUNG", "to_account_id": "ACC-SUPPLIER", "amount_vnd": 1_200_000, "transfer_note": note}).json()
        assert r["status"] == "FINAL" and "RULE_MATCH" not in r["reason_codes"], r   # người quen: được loại trừ
