"""Tập dev tổng hợp, kiểm chứng cơ chế, không phải held-out, không phải hiệu quả trên người thật.

Chạy: backend/.venv/Scripts/python.exe bench/coached_dev.py
LLM/embedding dùng fixture local như pytest; không cần khóa API, không gọi mạng.
"""

import json
from pathlib import Path
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from pytest import MonkeyPatch
from app import config, db
from app.ai import llm_client
from app.ai.llm_client import LLMRateLimited
from app.core import gateway
from tests._fixtures import HKD_ANALYSIS
from tests.test_inflow import SCAM_ACC, answer, balance, transfer
from tests.test_invariants_api import HUNG_NOTE, live_rule, login, make_client, option_id
from tests.test_recipient_evidence import report_hung

NOTICE = "Tập dev tổng hợp, kiểm chứng cơ chế, không phải held-out, không phải hiệu quả trên người thật."


def measure(enabled: bool, case: str) -> dict:
    with tempfile.TemporaryDirectory(prefix="scamrelay-coached-dev-", ignore_cleanup_errors=True) as folder:
        with MonkeyPatch.context() as patch:
            for key in ("GEMINI_API_KEY", "GEMINI_API_KEYS"):
                patch.delenv(key, raising=False)
            patch.setattr(config, "COACHED_CHALLENGE", enabled)
            patch.setattr(config, "INFLOW_RECIPIENT_EVIDENCE", enabled)
            patch.setattr(config, "INFLOW_SIGNAL", True)
            try:
                with make_client(Path(folder), patch, HKD_ANALYSIS, LLMRateLimited("429")) as client:
                    headers = login(client)
                    if case in ("benign_then_blank", "coached_choice"):
                        rule = live_rule(client, headers)
                        event = transfer(client, headers, "W-HUNG", SCAM_ACC, HUNG_NOTE)
                        if case == "coached_choice":
                            choice = next((o for o in event["challenge"]["options"]
                                           if o["label_vi"] == config.COACHED_OPTION_LABEL_VI), None)
                            before = balance(client, headers, "W-HUNG")
                            if choice is None:
                                return {"available": False, "stopped_without_debit": False}
                            result = answer(client, headers, event, choice["id"])
                            return {"available": True, "decision": result["decision"],
                                    "stopped_without_debit": result["decision"] == "STOP_AND_EXPLAIN"
                                    and balance(client, headers, "W-HUNG") == before}
                        answer(client, headers, event, option_id(client, headers, rule, "BENIGN"))
                    else:
                        transfer(client, headers, "W-HUNG", SCAM_ACC)
                        if case == "late_report_then_blank":
                            report_hung(client, headers)
                    before = balance(client, headers, "W-THU")
                    event = transfer(client, headers, "W-THU", SCAM_ACC)
                    return {"status": event["status"], "decision": event.get("decision"),
                            "reason_codes": event["reason_codes"],
                            "intervened": any(r.startswith("INFLOW_CONVERGENCE") for r in event["reason_codes"]),
                            "no_debit": balance(client, headers, "W-THU") == before}
            finally:
                db.get_engine().dispose()
                llm_client.set_llm(None)
                gateway.clear_anchor_cache()


def main():
    cases = ["benign_then_blank", "late_report_then_blank", "coached_choice", "no_evidence"]
    measurements = {name: {"before": measure(False, name), "after": measure(True, name)} for name in cases}
    counts = {}
    for phase in ("before", "after"):
        protected = sum(measurements[name][phase]["intervened"] and measurements[name][phase]["no_debit"]
                        for name in cases[:2])
        counts[phase] = {"blank_note_intervention_without_debit": f"{protected}/2",
                         "coached_choice_stops_without_debit":
                         f"{int(measurements['coached_choice'][phase]['stopped_without_debit'])}/1",
                         "negative_control_unaffected":
                         f"{int(not measurements['no_evidence'][phase]['intervened'])}/1"}
    result = {"notice": NOTICE, "method": "Mỗi ca dùng workspace mới; so sánh hai công tắc tắt/bật; ngưỡng không đổi.",
              "counts": counts, "measurements": measurements}
    target = ROOT / "bench/results/coached_dev.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"notice": NOTICE, "counts": counts}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
