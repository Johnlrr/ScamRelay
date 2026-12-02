"""Log chẩn đoán phải hiện nguyên nhân fallback, không chứa key hay bằng chứng (INV-05)."""

import asyncio
import json
import logging
from types import SimpleNamespace

import pytest

from app.ai import incident_ai, llm_client, rule_ai
from app.ai.llm_client import KeyRing, LLMClient, LLMError, log_gemini_failure
from app.schemas.incident import IncidentAnalysis
from app.schemas.llm_incident import IncidentAnalysisLLM
from tests._fixtures import FakeLLM, HKD_ANALYSIS


class ProviderError(Exception):
    def __init__(self, code, message):
        self.code = code
        super().__init__(message)


def events(caplog):
    return [json.loads(r.getMessage().removeprefix("gemini_failure "))
            for r in caplog.records if r.name == "scamrelay.gemini"]


@pytest.mark.parametrize(("error", "category", "status"), [
    (ProviderError(400, "API key not valid"), "invalid_api_key", 400),
    (ProviderError(400, "User location is not supported for the API use."), "unsupported_location", 400),
    (ProviderError(403, "API_KEY_IP_ADDRESS_BLOCKED"), "api_key_restricted", 403),
    (ProviderError(403, "SERVICE_DISABLED"), "api_disabled", 403),
    (ProviderError(403, "denied"), "permission_denied", 403),
    (ProviderError(404, "missing model"), "model_not_found", 404),
    (ProviderError(429, "RESOURCE_EXHAUSTED"), "quota_exhausted", 429),
    (ProviderError(503, "unavailable"), "provider_unavailable", 503),
    (TimeoutError(), "timeout", None),
    (json.JSONDecodeError("bad JSON", "synthetic-private-evidence", 0), "invalid_json", None),
    (None, "no_api_key", None),
])
def test_classifies_errors_without_logging_payload(caplog, error, category, status):
    with caplog.at_level(logging.WARNING, logger="scamrelay.gemini"):
        log_gemini_failure("test", error)
    assert events(caplog)[0]["category"] == category
    assert events(caplog)[0]["http_status"] == status
    assert "synthetic-private-evidence" not in caplog.text


def test_sdk_log_tracks_original_key_index_and_hides_sensitive_error(caplog):
    secret = "synthetic-private-key"
    evidence = "synthetic-private-evidence"

    async def fail(**kwargs):
        raise ProviderError(403, f"API_KEY_IP_ADDRESS_BLOCKED {secret} {evidence}")

    sdk = SimpleNamespace(aio=SimpleNamespace(models=SimpleNamespace(generate_content=fail)))
    client = LLMClient.__new__(LLMClient)
    client._types = SimpleNamespace(GenerateContentConfig=lambda **kwargs: None)
    client._ring = KeyRing([object(), sdk])
    client._ring.order()  # Lời gọi kế tiếp bắt đầu ở key thứ 2.
    client.model = "gemini-test"
    with caplog.at_level(logging.WARNING, logger="scamrelay.gemini"), pytest.raises(LLMError):
        asyncio.run(client.generate_json(evidence, IncidentAnalysisLLM, retries=1))
    logs = events(caplog)
    assert [e["attempt"] for e in logs] == [1, 2]
    assert all(e["key_index"] == 2 and e["key_count"] == 2 for e in logs)
    assert all(e["http_status"] == 403 and e["category"] == "api_key_restricted" for e in logs)
    assert secret not in caplog.text and evidence not in caplog.text


@pytest.mark.parametrize("operation", ["incident_fallback", "compile_fallback"])
def test_fallback_logs_provider_cause_without_leaking_exception(monkeypatch, caplog, operation):
    provider = ProviderError(400, "User location is not supported. synthetic-private-key")
    wrapped = LLMError("synthetic-private-evidence")
    wrapped.__cause__ = provider
    monkeypatch.setattr(llm_client, "_default", FakeLLM(wrapped))
    with caplog.at_level(logging.WARNING, logger="scamrelay.gemini"):
        if operation == "incident_fallback":
            result = asyncio.run(incident_ai.analyze_incident("synthetic test", None, False, []))
        else:
            result = asyncio.run(rule_ai.compile_rule(IncidentAnalysis.model_validate(HKD_ANALYSIS)))
        assert result.degraded
    event = next(e for e in events(caplog) if e["operation"] == operation)
    assert event["category"] == "unsupported_location" and event["http_status"] == 400
    assert "synthetic-private" not in caplog.text


def test_schema_validation_failure_does_not_log_model_output(monkeypatch, caplog):
    monkeypatch.setattr(llm_client, "_default", FakeLLM({"tactic_family": "synthetic-private-evidence"}))
    with caplog.at_level(logging.WARNING, logger="scamrelay.gemini"):
        result = asyncio.run(incident_ai.analyze_incident("synthetic test", None, False, []))
    assert result.degraded
    assert events(caplog)[0]["category"] == "schema_validation"
    assert "synthetic-private-evidence" not in caplog.text
