"""V4b: anchor do LLM viết dính chữ ("phi xac minh hokinhdoanh") được tách trước khi lưu luật.

Ca thật 02/12 trên deploy: anchor dính chữ có cosine 0,866 với câu demo, bản tách đạt 0,908 (ngưỡng 0,90), nên chú
Hùng không bị hỏi. Bước tách là tất định: không gọi LLM, không đổi ngưỡng, chỉ áp cho anchor của SEMANTIC_MATCH.
"""

from app.core.preprocess import split_glued
from app.core.validator import validate_llm_output
from tests._fixtures import draft_dict


def test_split_glued_known_cases():
    assert split_glued("phi xac minh hokinhdoanh") == "phi xac minh ho kinh doanh"
    assert split_glued("thanh toanphi xac thuc thue hkd") == "thanh toan phi xac thuc thue hkd"
    assert split_glued("nộp tiềnphí xác minh thuế") == "nop tien phi xac minh thue"


def test_split_glued_leaves_valid_text_alone():
    for text in ("xac thuc ho so cap nhat thue HKD", "chuyen tien momo", "ung dung zalo shopee",
                 "facebook vietcombank", "nop phi 500k", "nghieng truong nguyen thuong khuyen"):
        assert split_glued(text) is None, text


def test_validator_unglues_semantic_anchors_only():
    d = draft_dict()
    sem = next(c for c in d["conditions"] if c["op"] == "SEMANTIC_MATCH")
    sem["anchor_phrases"][0] = "phi xac minh hokinhdoanh"
    excl = next(c for c in d["conditions"] if c["op"] == "NOT_CONTAINS_ANY")
    excl["value_str_list"].append("thuenha")                       # không phải anchor: giữ nguyên
    v = validate_llm_output(d)
    assert v.ok, v.errors
    out = next(c for c in v.sanitized_draft.conditions if c.op == "SEMANTIC_MATCH")
    assert out.anchor_phrases[0] == "phi xac minh ho kinh doanh"
    assert any(w.startswith("V4b:") for w in v.warnings)
    out_excl = next(c for c in v.sanitized_draft.conditions if c.op == "NOT_CONTAINS_ANY")
    assert "thuenha" in out_excl.value_str_list
    # chạy lại validator trên bản đã tách: hợp lệ, không tách thêm
    again = validate_llm_output(v.sanitized_draft.model_dump())
    assert again.ok and not any(w.startswith("V4b:") for w in again.warnings)
