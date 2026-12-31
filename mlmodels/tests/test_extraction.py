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
from models.extraction import (
    extract_date_from_text,
    parse_page_text,
    extract_invoice_data
)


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


class TestDeterministicExtraction:
    """Unit tests for deterministic regex and OCR parsing algorithms."""

    def test_extract_date_bounds_and_priority(self):
        # 1. Reject invoice codes like MAA4-1044-2627 from being parsed as year 1044
        code_text = "Order Date: 06.07.2026 Invoice Details : TN-MAA4-1044-2627\nInvoice Date : 07.07.2026"
        extracted = extract_date_from_text(code_text)
        assert extracted == "2026-07-07"

        # 2. Textual month format e.g. "15 Oct 2026"
        textual = "Completed\n15 Oct 2026, 2:31pm"
        assert extract_date_from_text(textual) == "2026-10-15"

    def test_parse_upi_receipt_text(self):
        raw_receipt = (
            "To Conference Paper publish payment\n"
            "₹8,850\n"
            "Talfyn AI-Paper ID:610\n"
            "Completed\n"
            "15 Oct 2026, 2:31pm\n"
            "ICICI Bank 2481\n"
            "UPI transaction ID\n"
            "665401717465\n"
            "To: SYMBIOSIS UNIVERSITY OF APPLIED SCIENCES\n"
            "....7242\n"
            "From: RUTHUVARSHAN ELANGO (ICICI Bank)\n"
            "Google transaction ID\n"
            "CICAgPj20dPvPQ\n"
        )
        res = parse_page_text(raw_receipt)
        assert res["amount"] == 8850.0
        assert res["total_amount"] == 8850.0
        assert res["vendor"] == "SYMBIOSIS UNIVERSITY OF APPLIED SCIENCES"
        assert res["invoice_number"] == "665401717465"
        assert res["date"] == "2026-10-15"

    def test_parse_dual_total_gst_line(self):
        gst_text = (
            "Tax Invoice\n"
            "Sold By: Acme Electronics Pvt Ltd\n"
            "Invoice Number: INV-9876\n"
            "Invoice Date: 12.08.2026\n"
            "TOTAL: ₹18.00 ₹118.00\n"
        )
        res = parse_page_text(gst_text)
        assert res["amount"] == 118.00
        assert res["tax_amount"] == 18.00
        assert res["subtotal"] == 100.00
        assert res["vendor"] == "Acme Electronics Pvt Ltd"
        assert res["invoice_number"] == "INV-9876"
        assert res["date"] == "2026-08-12"

    def test_parse_college_fee_slip(self):
        receipt_text = (
            "M.KUMARASAMY COLLEGE OF ENGINEERING Existing Student\n"
            "PAYMENT SLIP\n"
            "Generation Date : 22/10/2026 14:30\n"
            "Registration No : 927623BAD093 Student Name : RUTHUVARSHAN E\n"
            "College Fees : 65000 Mess Fees : N/A\n"
            "Email ID : ruthuvarshan18@gmail.com Amount : 65000.00\n"
            "Amount (incl. service charges) : 65,000.00\n"
            "Payment Date : 22/10/2026\n"
            "URN\n"
            "194949788Status\n"
            "SuccessMode of Payment\n"
            "UPI\n"
        )
        res = parse_page_text(receipt_text)
        assert res["amount"] == 65000.00
        assert res["total_amount"] == 65000.00
        assert res["subtotal"] == 65000.00
        assert res["tax_amount"] == 0.0
        assert res["vendor"] == "M.KUMARASAMY COLLEGE OF ENGINEERING"
        assert res["invoice_number"] == "194949788"
        assert res["date"] == "2026-10-22"
        assert res["confidence"] == 0.95


class TestExtractionAPI:
    """Tests for the /api/extract/invoice and /api/extract/invoice/llm endpoints."""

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
