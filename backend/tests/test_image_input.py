"""Ảnh chụp màn hình (mở tải ảnh 02/12): MIME đúng, che PII trên kết quả đọc từ ảnh, chỉ có ảnh mà LLM lỗi thì
nói rõ chưa đọc được ảnh và mời gõ mô tả. LLM luôn được mock."""

from __future__ import annotations

import asyncio
import base64

from app.ai import llm_client
from app.ai.incident_ai import analyze_incident, image_mime
from app.ai.llm_client import LLMError
from app.config import IMAGE_UNREAD_SUMMARY_VI
from app.core import containment

from tests._fixtures import HKD_ANALYSIS, FakeLLM

PNG = base64.b64encode(b"\x89PNG\r\n\x1a\n-anh-tong-hop").decode()
JPEG = base64.b64encode(b"\xff\xd8\xff\xe0-anh-tong-hop").decode()


class SpyLLM(FakeLLM):
    def __init__(self, *responses):
        super().__init__(*responses)
        self.kw: list[dict] = []

    async def generate_json(self, prompt, schema, **kw):
        self.kw.append(kw)
        return await super().generate_json(prompt, schema, **kw)


def run(*args):
    return asyncio.run(analyze_incident(*args))


def test_image_mime_from_magic_bytes():
    assert image_mime(base64.b64decode(PNG)) == "image/png"
    assert image_mime(base64.b64decode(JPEG)) == "image/jpeg"
    assert image_mime(b"RIFF\x00\x00\x00\x00WEBPVP8 ") == "image/webp"
    assert image_mime(b"khong-ro") == "image/jpeg"


def test_png_sent_with_png_mime():
    spy = SpyLLM(HKD_ANALYSIS)
    llm_client.set_llm(spy)
    try:
        r = run("", PNG, False, [])
    finally:
        llm_client.set_llm(None)
    assert not r.degraded and spy.kw[0]["image_mime"] == "image/png"


def test_image_only_llm_down_says_image_unread():
    llm_client.set_llm(FakeLLM(LLMError("503 UNAVAILABLE")))
    try:
        r = run("", PNG, False, [])
    finally:
        llm_client.set_llm(None)
    assert r.degraded
    assert r.analysis.tactic_summary_vi == IMAGE_UNREAD_SUMMARY_VI
    assert "gõ vài dòng mô tả" in r.analysis.tactic_summary_vi
    assert containment.compute_mode(r.analysis) == "UNCLEAR"         # không kết luận an toàn (INV-03)
    assert r.analysis.otp_or_password_disclosed == "UNKNOWN"
    assert len(containment.actions_for("UNCLEAR", r.analysis.tactic_family)) > 0   # vẫn có việc cần làm


def test_image_plus_text_llm_down_keeps_keyword_fallback():
    llm_client.set_llm(FakeLLM(LLMError("503 UNAVAILABLE")))
    try:
        r = run("can bo thue doi phi xac minh ho kinh doanh", PNG, False, [])
    finally:
        llm_client.set_llm(None)
    assert r.degraded and r.analysis.tactic_summary_vi != IMAGE_UNREAD_SUMMARY_VI
    assert r.analysis.tactic_family == "FAKE_HKD_TAX_VERIFICATION"


def test_pii_read_from_image_is_masked_in_output():
    leaked = dict(HKD_ANALYSIS,
                  tactic_summary_vi="Kẻ gian gọi từ 0912 345 678, đòi chuyển 1.800.000đ.",
                  facts=[{"text": "Yêu cầu chuyển vào STK 1903 5550 1234.", "provenance": "OBSERVED_IN_EVIDENCE"}],
                  manipulation_cues=["Liên hệ qua số 0987654321"])
    llm_client.set_llm(FakeLLM(leaked))
    try:
        a = run("", PNG, False, []).analysis
    finally:
        llm_client.set_llm(None)
    shown = " ".join([a.tactic_summary_vi, *(f.text for f in a.facts), *a.manipulation_cues])
    for digits in ("0912", "345 678", "1903", "0987654321"):
        assert digits not in shown
    assert "1.800.000đ" in a.tactic_summary_vi                       # số tiền giữ nguyên
    assert "[SĐT]" in a.tactic_summary_vi and "[STK]" in a.facts[0].text


def test_text_only_output_not_remasked():
    out = dict(HKD_ANALYSIS, tactic_summary_vi="Đòi cập nhật mã số thuế năm 2026 cho hộ kinh doanh.")
    llm_client.set_llm(FakeLLM(out))
    try:
        a = run("can bo thue goi", None, False, []).analysis
    finally:
        llm_client.set_llm(None)
    assert a.tactic_summary_vi == "Đòi cập nhật mã số thuế năm 2026 cho hộ kinh doanh."
