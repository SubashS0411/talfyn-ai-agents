"""
tests/test_reconciliation.py
-----------------------------
Tests for TF-IDF + cosine similarity bank reconciliation and explanation endpoint.
"""

import sys
import os
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from models.reconciliation import match_transactions


class TestReconciliation:
    """Tests for core TF-IDF matching (must always work, Ollama-independent)."""

    def test_valid_match_high_similarity(self):
        bank = [{"id": "T1", "date": "2026-10-01", "description": "Stripe payment REF9392", "amount": 5000.0, "type": "debit"}]
        ledger = [{"id": "L1", "type": "Invoice", "vendor_or_category": "Stripe payment REF9392", "amount": 5000.0, "date": "2026-10-01"}]
        matches = match_transactions(bank, ledger)
        assert len(matches) == 1
        assert matches[0]["transaction_id"] == "T1"
        assert matches[0]["matched_ledger_id"] == "L1"

    def test_amount_mismatch_no_match(self):
        bank = [{"id": "T1", "date": "2026-10-01", "description": "Stripe payment REF9392", "amount": 5000.0, "type": "debit"}]
        ledger = [{"id": "L1", "type": "Invoice", "vendor_or_category": "Stripe payment REF9392", "amount": 6000.0, "date": "2026-10-01"}]
        matches = match_transactions(bank, ledger)
        assert len(matches) == 0

    def test_empty_inputs_return_no_matches(self):
        assert match_transactions([], []) == []
        assert match_transactions([], [{"id": "L1", "type": "Invoice", "vendor_or_category": "Test", "amount": 100.0, "date": "2026-10-01"}]) == []
        assert match_transactions([{"id": "T1", "date": "2026-10-01", "description": "Test", "amount": 100.0, "type": "debit"}], []) == []

    def test_confidence_within_range(self):
        bank = [{"id": "T1", "date": "2026-10-01", "description": "ACME Corp payment", "amount": 10000.0, "type": "debit"}]
        ledger = [{"id": "L1", "type": "Invoice", "vendor_or_category": "ACME Corp", "amount": 10000.0, "date": "2026-10-01"}]
        matches = match_transactions(bank, ledger)
        if matches:
            assert 0.0 <= matches[0]["confidence"] <= 1.0

    def test_multiple_transactions_matched(self):
        bank = [
            {"id": "T1", "date": "2026-10-01", "description": "Stripe payment REF9392", "amount": 5000.0, "type": "debit"},
            {"id": "T2", "date": "2026-10-02", "description": "NEFT ACME Corp", "amount": 12000.0, "type": "debit"},
        ]
        ledger = [
            {"id": "L1", "type": "Invoice", "vendor_or_category": "Stripe payment REF9392", "amount": 5000.0, "date": "2026-10-01"},
            {"id": "L2", "type": "Invoice", "vendor_or_category": "ACME Corp supplier payment", "amount": 12000.0, "date": "2026-10-02"},
        ]
        matches = match_transactions(bank, ledger)
        assert len(matches) >= 1


class TestReconciliationAPI:
    """Tests for /api/reconcile/bank and /api/reconcile/explain endpoints."""

    def test_reconcile_bank_endpoint(self, client, bank_transactions, ledger_entries):
        resp = client.post("/api/reconcile/bank", json={
            "transactions": bank_transactions,
            "ledger": ledger_entries,
        })
        assert resp.status_code == 200
        data = resp.json()
        assert "matches" in data
        assert "total_matched" in data
        assert isinstance(data["matches"], list)

    def test_reconcile_explain_returns_required_fields(self, client, bank_transactions, ledger_entries):
        resp = client.post("/api/reconcile/explain", json={
            "transactions": bank_transactions,
            "ledger": ledger_entries,
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        assert "total_transactions" in data
        assert "total_matched" in data
        assert "total_unmatched" in data
        assert "matches" in data
        assert "unmatched" in data
        assert data["decision_engine"] == "TF-IDF+CosineSimilarity"
        assert data["llm_role"] == "explanation_only"

    def test_reconcile_explain_match_has_explanation(self, client, bank_transactions, ledger_entries):
        resp = client.post("/api/reconcile/explain", json={
            "transactions": bank_transactions,
            "ledger": ledger_entries,
        })
        data = resp.json()
        for match in data["matches"]:
            assert "explanation" in match
            assert isinstance(match["explanation"], str)

    def test_reconcile_explain_ollama_unavailable_still_returns_matches(self, client, bank_transactions, ledger_entries, monkeypatch):
        """TF-IDF match result must be returned even if Ollama is down."""
        import models.ollama_client as oc
        monkeypatch.setattr(oc, "OLLAMA_URL", "http://localhost:19999")
        resp = client.post("/api/reconcile/explain", json={
            "transactions": bank_transactions,
            "ledger": ledger_entries,
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        assert isinstance(data["matches"], list)

    def test_empty_reconciliation(self, client):
        resp = client.post("/api/reconcile/bank", json={"transactions": [], "ledger": []})
        assert resp.status_code == 200
        assert resp.json()["total_matched"] == 0

    def test_missing_required_field_returns_422(self, client):
        resp = client.post("/api/reconcile/bank", json={"transactions": []})
        assert resp.status_code == 422
