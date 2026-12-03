"""Hồ sơ mẫu cho FraudOps (docs/upgrade/04 B10): dữ liệu tổng hợp, is_seed=True, KHÔNG có lượt chạy tác tử.

Frontend hiện nhãn "Dữ liệu mô phỏng". Không seed thủ đoạn của tình huống Lạ trong Judge Mode, không có PII.
"""

from __future__ import annotations

from datetime import timedelta

from sqlmodel import Session

from app.models import CaseRecord, new_id, utcnow

SEED_CASES = [
    dict(classification="LIKELY_LEGIT", status="NEEDS_REVIEW", amount=650_000, note="thanh toan tien dien thang 11",
         explanation="Dữ liệu mô phỏng. Có vẻ hợp lệ: người dùng báo nhầm khoản thanh toán hóa đơn định kỳ; "
                     "không có dấu hiệu thao túng, không lộ OTP.",
         missing=[]),
    dict(classification="UNCERTAIN", status="NEEDS_REVIEW", amount=2_000_000, note="chuyen khoan",
         explanation="Dữ liệu mô phỏng. Chưa rõ: người nhận mới, nội dung chuyển khoản chung chung, "
                     "người dùng chưa gửi đoạn chat.",
         missing=["Chưa có ảnh hoặc đoạn chat làm bằng chứng.", "Chưa rõ người dùng đã đọc mã OTP hay chưa."]),
]


def seed_demo_cases(s: Session, workspace_id: str) -> int:
    now = utcnow()
    for i, c in enumerate(SEED_CASES):
        s.add(CaseRecord(
            id=new_id("CASE"), workspace_id=workspace_id, source="SEED", status=c["status"],
            classification=c["classification"], explanation_vi=c["explanation"], missing_info_vi=c["missing"],
            evidence_json={"text_masked": None, "transfer_note": c["note"], "amount_vnd": c["amount"],
                           "to_account_id": None},
            is_seed=True, created_at=now - timedelta(hours=2 + i), updated_at=now - timedelta(hours=2 + i)))
    s.commit()
    return len(SEED_CASES)
