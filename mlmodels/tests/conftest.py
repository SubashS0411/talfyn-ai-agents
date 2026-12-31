"""
tests/conftest.py
-----------------
Shared pytest fixtures and configuration for Talfyn AI test suite.
"""

import sys
import os
import pytest
from fastapi.testclient import TestClient

# Ensure the mlmodels package root is on the path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from main import app


@pytest.fixture(scope="session")
def client():
    """FastAPI test client — reused across the session."""
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="session")
def ollama_available(client):
    """Returns True if Ollama is reachable and talfyn-qwen is loaded."""
    resp = client.get("/api/ollama/health")
    return resp.status_code == 200 and resp.json().get("ok", False)


# ── Sample data fixtures ──────────────────────────────────────────────────────

@pytest.fixture
def normal_expense():
    return {
        "employee_id": "EMP001",
        "description": "Team lunch at office canteen",
        "category": "lunch",
        "amount": 150.0,
        "policies": ["Employees can claim up to 200 for lunch"],
    }


@pytest.fixture
def policy_violating_expense():
    return {
        "employee_id": "EMP102",
        "description": "Dinner with client at Taj Hotel",
        "category": "lunch",
        "amount": 4500.0,
        "policies": [
            "Employees can claim up to 200 for lunch",
            "meal allowance is capped at 500",
        ],
    }


@pytest.fixture
def normal_transaction():
    return {
        "vendor": "Stationery Store",
        "amount": 350.0,
        "historical_amounts": [300.0, 320.0, 310.0, 340.0, 330.0, 325.0],
    }


@pytest.fixture
def high_risk_transaction():
    return {
        "vendor": "ABC Suppliers",
        "amount": 18500.0,
        "employee_id": "EMP102",
        "historical_amounts": [500.0, 480.0, 510.0, 495.0, 505.0, 490.0, 515.0],
    }


@pytest.fixture
def bank_transactions():
    return [
        {
            "id": "TXN001",
            "date": "2026-10-01",
            "description": "ACH STRIPE TRANS REF-9392",
            "amount": 5000.0,
            "type": "debit",
        },
        {
            "id": "TXN002",
            "date": "2026-10-02",
            "description": "NEFT PAYMENT ACME CORP",
            "amount": 12000.0,
            "type": "debit",
        },
    ]


@pytest.fixture
def ledger_entries():
    return [
        {
            "id": "LED001",
            "type": "Invoice",
            "vendor_or_category": "Stripe payment REF9392",
            "amount": 5000.0,
            "date": "2026-10-01",
        },
        {
            "id": "LED002",
            "type": "Invoice",
            "vendor_or_category": "ACME Corp supplier payment",
            "amount": 12000.0,
            "date": "2026-10-02",
        },
    ]
