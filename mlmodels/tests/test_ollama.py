"""
tests/test_ollama.py
---------------------
Tests for Ollama client connectivity, model availability, and error handling.
"""

import sys
import os
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from models.ollama_client import check_ollama_health, query_ollama, query_ollama_json, OLLAMA_MODEL, OLLAMA_URL


class TestOllamaHealth:
    def test_health_returns_structured_response(self):
        result = check_ollama_health()
        assert "ok" in result
        assert "message" in result
        assert "model" in result
        assert "url" in result
        assert isinstance(result["ok"], bool)

    def test_health_reports_correct_model(self):
        result = check_ollama_health()
        assert result["model"] == OLLAMA_MODEL

    def test_health_reports_correct_url(self):
        result = check_ollama_health()
        assert result["url"] == OLLAMA_URL


class TestOllamaUnavailable:
    """Tests that graceful fallbacks work when Ollama is unreachable."""

    def test_query_ollama_returns_fallback_on_connection_error(self, monkeypatch):
        import models.ollama_client as client
        original = client.OLLAMA_URL
        client.OLLAMA_URL = "http://localhost:19999"  # unreachable
        try:
            result = client.query_ollama("test prompt")
            assert result.startswith("[Ollama Unavailable]")
        finally:
            client.OLLAMA_URL = original

    def test_query_ollama_json_returns_empty_dict_on_failure(self, monkeypatch):
        import models.ollama_client as client
        original = client.OLLAMA_URL
        client.OLLAMA_URL = "http://localhost:19999"
        try:
            result = client.query_ollama_json("extract JSON")
            assert result == {}
        finally:
            client.OLLAMA_URL = original

    def test_health_check_fails_gracefully_on_connection_error(self, monkeypatch):
        import models.ollama_client as client
        original = client.OLLAMA_URL
        client.OLLAMA_URL = "http://localhost:19999"
        try:
            result = client.check_ollama_health()
            assert result["ok"] is False
            assert "Ollama" in result["message"]
        finally:
            client.OLLAMA_URL = original


class TestOllamaJsonParsing:
    """Tests for JSON extraction robustness."""

    def test_malformed_json_returns_empty_dict(self):
        import models.ollama_client as client
        # Monkeypatch query_ollama to return invalid JSON
        import unittest.mock as mock
        with mock.patch.object(client, "query_ollama", return_value="not valid json {{ }}"):
            result = client.query_ollama_json("some prompt")
            assert result == {}

    def test_json_in_code_fence_is_parsed(self):
        import models.ollama_client as client
        import unittest.mock as mock
        fenced = '```json\n{"vendor_name": "Acme", "total_amount": 500}\n```'
        with mock.patch.object(client, "query_ollama", return_value=fenced):
            result = client.query_ollama_json("some prompt")
            assert result.get("vendor_name") == "Acme"
            assert result.get("total_amount") == 500

    def test_ollama_unavailable_prefix_returns_empty_dict(self):
        import models.ollama_client as client
        import unittest.mock as mock
        with mock.patch.object(client, "query_ollama", return_value="[Ollama Unavailable] connection failed"):
            result = client.query_ollama_json("some prompt")
            assert result == {}
