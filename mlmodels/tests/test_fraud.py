"""
tests/test_fraud.py
--------------------
Tests for Isolation Forest fraud/anomaly detection and explanation endpoint.
"""

import sys
import os
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from models.fraud_detection import analyze_risk


class TestFraudDetection:
    """Tests for core Isolation Forest ML (must always work, Ollama-independent)."""

    def test_normal_transaction_low_risk(self):
        historical = [300.0, 310.0, 295.0, 305.0, 315.0, 308.0, 298.0]
        result = analyze_risk("Supplier A", 310.0, historical)
        assert result["risk_level"] == "low"
        assert len(result["findings"]) == 0

    def test_anomalous_transaction_high_risk(self):
        historical = [300.0, 310.0, 295.0, 305.0, 315.0, 308.0, 298.0]
        result = analyze_risk("Supplier A", 18500.0, historical)
        assert result["risk_level"] == "high"
        assert len(result["findings"]) > 0

    def test_high_amount_no_history_triggers_heuristic(self):
        result = analyze_risk("Unknown Vendor", 15000.0, [])
        assert result["risk_level"] == "high"

    def test_low_amount_no_history_is_low_risk(self):
        result = analyze_risk("Known Vendor", 500.0, [])
        assert result["risk_level"] == "low"

    def test_result_has_required_keys(self):
        result = analyze_risk("Vendor", 1000.0, [])
        assert "risk_level" in result
        assert "findings" in result

    def test_findings_is_list(self):
        result = analyze_risk("Vendor", 1000.0, [500.0, 600.0, 550.0, 520.0, 580.0])
        assert isinstance(result["findings"], list)

    def test_risk_level_is_valid_value(self):
        result = analyze_risk("Vendor", 1000.0, [])
        assert result["risk_level"] in ("low", "medium", "high")


class TestFraudAPI:
    """Tests for /api/analyze/risk and /api/analyze/risk/explain endpoints."""

    def test_risk_endpoint_low_risk(self, client):
        resp = client.post("/api/analyze/risk", json={
            "vendor": "Stationery Store",
            "amount": 300.0,
            "historical_amounts": [300.0, 300.0, 300.0, 300.0, 300.0, 300.0, 300.0, 300.0],
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["risk_level"] == "low"

    def test_risk_endpoint_high_risk(self, client):
        resp = client.post("/api/analyze/risk", json={
            "vendor": "ABC Suppliers",
            "amount": 18500.0,
            "historical_amounts": [500.0, 480.0, 510.0, 495.0, 505.0, 490.0, 515.0],
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["risk_level"] == "high"

    def test_risk_explain_endpoint_returns_required_fields(self, client):
        resp = client.post("/api/analyze/risk/explain", json={
            "vendor": "ABC Suppliers",
            "amount": 18500.0,
            "employee_id": "EMP102",
            "historical_amounts": [500.0, 480.0, 510.0, 495.0, 505.0, 490.0, 515.0],
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        assert "risk_level" in data
        assert "findings" in data
        assert "explanation" in data
        assert data["decision_engine"] == "IsolationForest"
        assert data["llm_role"] == "explanation_only"

    def test_risk_explain_does_not_modify_decision(self, client):
        """Isolation Forest result must be identical with or without explanation."""
        payload = {
            "vendor": "ABC Suppliers",
            "amount": 18500.0,
            "historical_amounts": [500.0, 480.0, 510.0, 495.0, 505.0, 490.0, 515.0],
        }
        ml_resp = client.post("/api/analyze/risk", json=payload)
        ml_data = ml_resp.json()

        explain_resp = client.post("/api/analyze/risk/explain", json={**payload, "employee_id": "EMP102"})
        explain_data = explain_resp.json()

        assert ml_data["risk_level"] == explain_data["risk_level"]
        assert len(ml_data["findings"]) == len(explain_data["findings"])

    def test_risk_explain_ollama_unavailable_still_returns_decision(self, client, monkeypatch):
        """Core Isolation Forest result must be returned even if Ollama is down."""
        import models.ollama_client as oc
        monkeypatch.setattr(oc, "OLLAMA_URL", "http://localhost:19999")
        resp = client.post("/api/analyze/risk/explain", json={
            "vendor": "ABC Suppliers",
            "amount": 18500.0,
            "historical_amounts": [500.0, 480.0, 510.0, 495.0, 505.0, 490.0, 515.0],
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        assert data["risk_level"] == "high"
        assert isinstance(data["explanation"], str)

    def test_empty_historical_amounts(self, client):
        resp = client.post("/api/analyze/risk/explain", json={
            "vendor": "New Vendor",
            "amount": 5000.0,
            "historical_amounts": [],
        })
        assert resp.status_code == 200

    def test_invalid_amount_type_returns_422(self, client):
        resp = client.post("/api/analyze/risk", json={
            "vendor": "Test",
            "amount": "invalid",
        })
        assert resp.status_code == 422
