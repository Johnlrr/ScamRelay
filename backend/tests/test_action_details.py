"""Thẻ việc cần làm không có kênh trong registry vẫn có hướng dẫn, và hướng dẫn mặc định không chứa SĐT/link."""

import re

from app.core import containment


def test_cards_without_registry_entry_still_guide():
    hkd = containment.actions_for("MANIPULATION", "FAKE_HKD_TAX_VERIFICATION")
    assert [c.id for c in hkd] == ["STOP_TRANSFER", "VERIFY_TAX_OFFICIAL", "CALL_WALLET_HOTLINE_LOCK"]
    assert all(c.detail_vi for c in hkd)
    for mode in ("MANIPULATION", "COMPROMISE", "UNCLEAR"):
        for c in containment.actions_for(mode, "OTHER"):
            assert c.title_vi


def test_default_details_have_no_contact():
    for text in containment.DEFAULT_DETAILS.values():
        assert not re.search(r"\d{4,}|https?://|www\.|@", text), text
