"""
tests/test_assistant.py
-----------------------
Tests for the Finance Assistant endpoint.
"""

import sys
import os
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))


class TestAssistantAPI:
    def test_assistant_returns_answer(self, client):
        resp = client.post("/api/assistant", json={
            "question": "What is an invoice?",
            "context": "An invoice is a document issued by a seller."
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] in (True, False)
        assert "answer" in data

    def test_assistant_empty_question_returns_422(self, client):
        resp = client.post("/api/assistant", json={
            "question": "",
        })
        assert resp.status_code == 422

    def test_assistant_missing_question_returns_422(self, client):
        resp = client.post("/api/assistant", json={})
        assert resp.status_code == 422

    def test_assistant_ollama_unavailable_graceful_fallback(self, client, monkeypatch):
        import models.ollama_client as oc
        monkeypatch.setattr(oc, "OLLAMA_URL", "http://localhost:19999")

        resp = client.post("/api/assistant", json={
            "question": "Hello?",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is False
        assert data["ollama_available"] is False
        assert "unavailable" in data["answer"].lower()
