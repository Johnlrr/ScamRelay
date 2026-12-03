"""Tool GIẢ LẬP "kiểm tra nguồn ngoài" (docs/upgrade/00 §7). Thay bằng MCP tìm kiếm thật sau cuộc thi.

Chỉ nhận `tactic_family` (không bao giờ gửi PII hay ghi chú giao dịch), đọc file tổng hợp, không gọi mạng.
Kết quả chỉ được NÂNG phân loại UNCERTAIN → SUSPECTED_FRAUD; không bao giờ hạ xuống LIKELY_LEGIT.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

MOCK_PATH = Path(__file__).resolve().parents[2] / "data" / "external_check_mock.json"
SOURCE_SUFFIX_VI = "theo kiểm tra nguồn ngoài (mô phỏng)"


@lru_cache(maxsize=1)
def _entries() -> dict[str, list[str]]:
    try:
        return json.loads(MOCK_PATH.read_text(encoding="utf-8")).get("entries", {})
    except (OSError, ValueError):
        return {}


def external_check(tactic_family: str | None) -> list[str]:
    if not tactic_family or tactic_family == "OTHER_NEW":
        return []
    return list(_entries().get(tactic_family, []))


def upgrade(classification: str | None, hits: list[str]) -> str | None:
    """Chỉ nâng UNCERTAIN → SUSPECTED_FRAUD. Mọi trường hợp khác giữ nguyên."""
    if hits and classification == "UNCERTAIN":
        return "SUSPECTED_FRAUD"
    return classification
