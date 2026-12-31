"""
tests/test_policy.py
---------------------
Tests for expense policy evaluation (SVM) and explanation endpoint.
"""

import sys
import os
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from models.expense_agent import evaluate_expense_policy, detect_policy_conflicts


class TestPolicyEvaluation:
    """Tests for the SVM-based policy evaluation (core ML — must always work)."""

    def test_approved_expense_within_limit(self):
        result = evaluate_expense_policy(
            "lunch", 150.0, ["Employees can claim up to 200 for lunch"]
        )
        assert result["status"] == "approved"
        assert len(result["violations"]) == 0
        assert result["risk_level"] in ("low", "medium", "high")

    def test_rejected_expense_over_limit(self):
        result = evaluate_expense_policy(
            "lunch", 4500.0, ["lunch allowance is capped at 500"]
        )
        assert result["status"] == "needs_review"
        assert len(result["violations"]) > 0

    def test_high_amount_triggers_global_rule(self):
        result = evaluate_expense_policy("misc", 15000.0, [])
        assert result["status"] == "needs_review"
        assert any("10,000" in v or "10000" in v for v in result["violations"])

    def test_empty_policies_uses_global_rules(self):
        result = evaluate_expense_policy("travel", 500.0, [])
        assert "status" in result
        assert "violations" in result
        assert "confidence" in result

    def test_confidence_is_between_0_and_1(self):
        result = evaluate_expense_policy("lunch", 100.0, [])
        assert 0.0 <= result["confidence"] <= 1.0

    def test_result_has_required_keys(self):
        result = evaluate_expense_policy("travel", 3000.0, ["travel allowance is 5000"])
        for key in ("violations", "risk_level", "confidence", "status"):
            assert key in result


class TestPolicyConflict:
    """Tests for SVM-based policy conflict detection."""

    def test_conflicting_lunch_policies(self):
        result = detect_policy_conflicts(
            new_policy="meal allowance is capped at 800",
            existing_policies=["Employees can claim up to 200 for lunch"],
        )
        assert "has_conflict" in result

    def test_no_conflict_different_categories(self):
        result = detect_policy_conflicts(
            new_policy="flights must be booked under 10000",
            existing_policies=["lunch allowance is capped at 500"],
        )
        assert "has_conflict" in result

    def test_empty_existing_policies(self):
        result = detect_policy_conflicts("lunch limit is 300", [])
        assert result["has_conflict"] is False


class TestPolicyAPI:
    """Tests for the /api/analyze/policy and /api/analyze/policy/explain endpoints."""

    def test_policy_endpoint_approved(self, client):
        resp = client.post("/api/analyze/policy", json={
            "category": "lunch",
            "amount": 150.0,
            "policies": ["Employees can claim up to 200 for lunch"],
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "approved"

    def test_policy_endpoint_violation(self, client):
        resp = client.post("/api/analyze/policy", json={
            "category": "lunch",
            "amount": 5000.0,
            "policies": ["lunch allowance is capped at 500"],
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "needs_review"
        assert len(data["violations"]) > 0

    def test_policy_explain_endpoint_returns_required_fields(self, client):
        resp = client.post("/api/analyze/policy/explain", json={
            "employee_id": "EMP102",
            "description": "Dinner with client at Taj",
            "category": "lunch",
            "amount": 4500.0,
            "policies": ["lunch allowance is capped at 500"],
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        assert "decision" in data
        assert "explanation" in data
        assert "violations" in data
        assert data["decision_engine"] == "SVM+PolicyRules"
        assert data["llm_role"] == "explanation_only"

    def test_policy_explain_does_not_modify_decision(self, client):
        """SVM decision must be identical with or without the explanation."""
        payload = {
            "category": "lunch",
            "amount": 4500.0,
            "policies": ["lunch allowance is capped at 500"],
        }
        # Deterministic result
        ml_resp = client.post("/api/analyze/policy", json=payload)
        ml_data = ml_resp.json()

        # Explained result
        explain_resp = client.post("/api/analyze/policy/explain", json={
            **payload, "employee_id": "EMP102",
        })
        explain_data = explain_resp.json()

        assert ml_data["status"] == ("needs_review" if explain_data["decision"] in ("NEEDS_REVIEW", "REJECTED") else "approved")
        assert ml_data["violations"] == explain_data["violations"]
        assert abs(ml_data["confidence"] - explain_data["confidence"]) < 0.001

    def test_policy_explain_ollama_unavailable_still_returns_decision(self, client, monkeypatch):
        """Core SVM result must be returned even if Ollama is down."""
        import models.ollama_client as oc
        monkeypatch.setattr(oc, "OLLAMA_URL", "http://localhost:19999")
        resp = client.post("/api/analyze/policy/explain", json={
            "category": "lunch",
            "amount": 4500.0,
            "policies": ["lunch allowance is capped at 500"],
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        assert len(data["violations"]) > 0
        assert isinstance(data["explanation"], str)

    def test_policy_conflict_endpoint(self, client):
        resp = client.post("/api/analyze/policy_conflict", json={
            "new_policy": "meal allowance is capped at 800",
            "existing_policies": ["Employees can claim up to 200 for lunch"],
        })
        assert resp.status_code == 200
        assert "has_conflict" in resp.json()

    def test_invalid_input_returns_422(self, client):
        resp = client.post("/api/analyze/policy/explain", json={
            "amount": "not_a_number",
            "policies": [],
        })
        assert resp.status_code == 422
