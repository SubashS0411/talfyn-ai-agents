"""
tests/test_extraction.py
-------------------------
Tests for deterministic OCR invoice extraction and Qwen3 LLM extraction.
"""

import sys
import os
import pytest
from io import BytesIO

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from main import _validate_invoice_fields


class TestInvoiceValidation:
    """Tests for the LLM field validation function."""

    def test_valid_fields_are_accepted(self):
        data = {
            "vendor_name": "ABC Tech",
            "invoice_number": "INV-1234",
            "invoice_date": "2026-10-15",
            "total_amount": 1500.50,
            "currency": "INR",
        }
        validated = _validate_invoice_fields(data)
        assert validated["vendor_name"] == "ABC Tech"
        assert validated["invoice_number"] == "INV-1234"
        assert validated["invoice_date"] == "2026-10-15"
        assert validated["total_amount"] == 1500.50
        assert validated["currency"] == "INR"

    def test_invalid_date_is_cleared(self):
        data = {"invoice_date": "15th October 2026"}
        validated = _validate_invoice_fields(data)
        assert validated["invoice_date"] == ""

    def test_string_amount_is_converted(self):
        data = {"total_amount": "1,500.50"}
        validated = _validate_invoice_fields(data)
        assert validated["total_amount"] == 1500.50

    def test_invalid_amount_is_zero(self):
        data = {"total_amount": "not_a_number"}
        validated = _validate_invoice_fields(data)
        assert validated["total_amount"] == 0.0

    def test_unsupported_currency_is_cleared(self):
        data = {"currency": "XYZ"}
        validated = _validate_invoice_fields(data)
        assert validated["currency"] == ""

    def test_missing_fields_get_defaults(self):
        validated = _validate_invoice_fields({})
        assert validated["vendor_name"] == ""
        assert validated["invoice_number"] == ""
        assert validated["invoice_date"] == ""
        assert validated["total_amount"] == 0.0
        assert validated["currency"] == ""


class TestExtractionAPI:
    """Tests for the /api/extract/invoice/llm endpoint."""

    @pytest.fixture
    def mock_pdf(self):
        return ("test.pdf", BytesIO(b"%PDF-1.4 mock pdf data"), "application/pdf")

    def test_extract_invoice_deterministic(self, client, mock_pdf):
        """Standard OCR endpoint should not fail on dummy data (might return empty strings)."""
        resp = client.post(
            "/api/extract/invoice",
            files={"file": mock_pdf}
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "vendor" in data
        assert "amount" in data
        assert "date" in data

    def test_extract_invoice_llm(self, client, mock_pdf):
        """LLM enhanced extraction endpoint."""
        resp = client.post(
            "/api/extract/invoice/llm",
            files={"file": mock_pdf}
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "ocr_vendor" in data
        assert "llm_extracted" in data
        assert "vendor_name" in data
        assert "total_amount" in data
        assert "extraction_method" in data

    def test_missing_file_returns_422(self, client):
        resp = client.post("/api/extract/invoice/llm")
        assert resp.status_code == 422
