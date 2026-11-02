"""
main.py — Talfyn AI FastAPI Engine
====================================
Architecture:
    Existing ML models (SVM / Isolation Forest / TF-IDF / OCR) make ALL decisions.
    Local Qwen3 via Ollama ONLY provides explanations, summaries and extraction.
    No financial data leaves this machine.

Endpoints:
    GET  /                             — service health
    GET  /api/ollama/health            — Ollama + model health

    POST /api/extract/invoice          — OCR/PDF extraction (deterministic)
    POST /api/extract/invoice/llm      — OCR + Qwen3 structured extraction

    POST /api/analyze/risk             — Isolation Forest fraud/anomaly detection
    POST /api/analyze/risk/explain     — fraud detection + Qwen3 explanation (one call)

    POST /api/reconcile/bank           — TF-IDF + cosine similarity matching
    POST /api/reconcile/explain        — reconciliation + Qwen3 explanation (one call)

    POST /api/analyze/policy           — SVM expense policy evaluation
    POST /api/analyze/policy/explain   — policy evaluation + Qwen3 explanation (one call)
    POST /api/analyze/policy_conflict  — SVM policy conflict detection

    POST /api/assistant                — local Qwen3 finance assistant
"""

import datetime
import re
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, field_validator
from typing import List, Optional, Any
import uvicorn

# ── ML modules (authoritative decision systems) ──────────────────────────────
from models.extraction import extract_invoice_data, extract_invoice_data_with_llm
from models.fraud_detection import analyze_risk, explain_fraud_result
from models.reconciliation import match_transactions, explain_reconciliation_result
from models.expense_agent import (
    evaluate_expense_policy,
    detect_policy_conflicts,
    explain_expense_result,
)
from models.ollama_client import check_ollama_health, query_ollama

app = FastAPI(
    title="Talfyn AI Engine",
    version="2.0.0",
    description=(
        "Finance intelligence backend. "
        "ML models (SVM, Isolation Forest, TF-IDF) are authoritative decision systems. "
        "Local Qwen3 (via Ollama) is the explanation/extraction layer only. "
        "No data leaves this machine."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Request / Response Schemas ────────────────────────────────────────────────

class Transaction(BaseModel):
    id: str
    date: str
    description: str
    amount: float
    type: str

class LedgerEntry(BaseModel):
    id: str
    type: str
    vendor_or_category: str
    amount: float
    date: str

class ReconciliationRequest(BaseModel):
    transactions: List[Transaction]
    ledger: List[LedgerEntry]

class RiskRequest(BaseModel):
    vendor: str
    amount: float
    historical_amounts: List[float] = []

class RiskExplainRequest(BaseModel):
    """Full fraud analysis + explanation in one call."""
    vendor: str
    amount: float
    historical_amounts: List[float] = []
    employee_id: Optional[str] = None

class PolicyRequest(BaseModel):
    category: str
    amount: float
    policies: List[str]

class PolicyExplainRequest(BaseModel):
    """Full policy evaluation + explanation in one call."""
    category: str
    amount: float
    policies: List[str]
    employee_id: Optional[str] = None
    description: Optional[str] = None

class PolicyConflictRequest(BaseModel):
    new_policy: str
    existing_policies: List[str]

class ReconciliationExplainRequest(BaseModel):
    """Full reconciliation + explanation in one call."""
    transactions: List[Transaction]
    ledger: List[LedgerEntry]

class AssistantRequest(BaseModel):
    question: str
    context: Optional[str] = None

    @field_validator("question")
    @classmethod
    def question_not_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("question must not be empty")
        return v.strip()

# Legacy explain-only schemas (kept for backward compatibility)
class FraudExplainRequest(BaseModel):
    vendor: str
    amount: float
    risk_result: dict

class LegacyReconciliationExplainRequest(BaseModel):
    txn_description: str
    ledger_description: str
    confidence: float
    matched: bool

class ExpenseExplainRequest(BaseModel):
    category: str
    amount: float
    policy_result: dict


# ── Helpers ──────────────────────────────────────────────────────────────────

def _safe_error(e: Exception) -> str:
    """Return a safe error message — never expose stack traces to frontend."""
    return f"An internal error occurred: {type(e).__name__}"


def _validate_invoice_fields(llm_data: dict) -> dict:
    """
    Validates LLM-extracted invoice fields.
    Returns only safe, validated values.
    Never blindly trusts LLM output.
    """
    ALLOWED_CURRENCIES = {"INR", "USD", "EUR", "GBP", "AED", "SGD", "JPY", "CAD", "AUD"}
    validated = {
        "vendor_name": "",
        "invoice_number": "",
        "invoice_date": "",
        "subtotal": 0.0,
        "tax_amount": 0.0,
        "total_amount": 0.0,
        "currency": "",
    }

    # vendor_name — string, max 100 chars
    vn = llm_data.get("vendor_name", "")
    if isinstance(vn, str) and vn.strip():
        validated["vendor_name"] = vn.strip()[:100]

    # invoice_number — string, max 50 chars
    inv_num = llm_data.get("invoice_number", "")
    if isinstance(inv_num, str) and inv_num.strip():
        validated["invoice_number"] = inv_num.strip()[:50]

    # invoice_date — validate ISO format
    inv_date = llm_data.get("invoice_date", "")
    if isinstance(inv_date, str) and inv_date.strip():
        try:
            datetime.date.fromisoformat(inv_date.strip())
            validated["invoice_date"] = inv_date.strip()
        except ValueError:
            validated["invoice_date"] = ""

    # total_amount — must be a non-negative number
    amt = llm_data.get("total_amount", 0)
    try:
        amt_float = float(str(amt).replace(",", "").replace("₹", "").strip())
        if amt_float >= 0:
            validated["total_amount"] = round(amt_float, 2)
    except (ValueError, TypeError):
        validated["total_amount"] = 0.0

    # tax_amount — must be a non-negative number
    tax = llm_data.get("tax_amount", 0)
    try:
        tax_float = float(str(tax).replace(",", "").replace("₹", "").strip())
        if tax_float >= 0:
            validated["tax_amount"] = round(tax_float, 2)
    except (ValueError, TypeError):
        validated["tax_amount"] = 0.0

    # subtotal — must be a non-negative number
    sub = llm_data.get("subtotal", 0)
    try:
        sub_float = float(str(sub).replace(",", "").replace("₹", "").strip())
        if sub_float >= 0:
            validated["subtotal"] = round(sub_float, 2)
    except (ValueError, TypeError):
        validated["subtotal"] = 0.0

    # currency — must be in allowed set
    curr = str(llm_data.get("currency", "")).strip().upper()
    if curr in ALLOWED_CURRENCIES:
        validated["currency"] = curr

    return validated


# ── Service Health ────────────────────────────────────────────────────────────

@app.get("/", tags=["Health"])
def health_check():
    """Service liveness check."""
    return {"status": "ok", "service": "Talfyn AI Engine", "version": "2.0.0"}


@app.get("/api/ollama/health", tags=["Health"])
def ollama_health():
    """
    Checks local Ollama server connectivity and talfyn-qwen model availability.
    No financial data is involved.
    """
    return check_ollama_health()


# ── Phase 4 — Invoice Extraction ─────────────────────────────────────────────

@app.post("/api/extract/invoice", tags=["Invoice"])
async def process_invoice(file: UploadFile = File(...)):
    """
    Deterministic OCR/PDF extraction using Tesseract and PyPDF2.
    Returns vendor, amount, date, confidence.
    """
    try:
        content = await file.read()
        return extract_invoice_data(content, file.filename)
    except Exception as e:
        raise HTTPException(status_code=500, detail=_safe_error(e))


@app.post("/api/extract/invoice/llm", tags=["Invoice"])
async def process_invoice_with_llm(file: UploadFile = File(...)):
    """
    Phase 4 — Full invoice intelligence pipeline:
      1. Existing OCR/PDF extraction (authoritative)
      2. Local Qwen3 structured field extraction from raw text
      3. Deterministic field validation
      4. Merged, validated result

    Schema returned:
        vendor_name, invoice_number, invoice_date, total_amount, currency,
        ocr_vendor, ocr_amount, ocr_date, ocr_confidence,
        llm_extracted (validated), raw_text_snippet
    """
    try:
        content = await file.read()

        # Step 1: Deterministic OCR (always runs, always authoritative)
        ocr_result = extract_invoice_data(content, file.filename)
        raw_text = ocr_result.get("raw_text_snippet", "")

        # Step 2: LLM extraction (only if we have useful text)
        llm_validated = {}
        llm_raw = {}
        if raw_text.strip() and not raw_text.startswith("No text") and not raw_text.startswith("Failed"):
            from models.ollama_client import query_ollama_json

            system_prompt = (
                "You are a document data extractor for a finance application. "
                "Extract structured invoice data from the text provided. "
                "Distinguish carefully between Subtotal (amount before tax), Tax Amount (total GST/VAT/tax), and Total Amount (grand total). "
                "Respond ONLY with a valid JSON object — no explanations, no markdown. "
                "Use ISO date format (YYYY-MM-DD) for dates. "
                "Use numeric values (not strings) for amounts. "
                "If a field is not found, use an empty string or 0."
            )
            prompt = (
                f"Extract invoice fields from this text and return ONLY valid JSON:\n\n"
                f"{raw_text}\n\n"
                '{"vendor_name":"","invoice_number":"","invoice_date":"","subtotal":0.0,"tax_amount":0.0,"total_amount":0.0,"currency":"INR"}'
            )
            llm_raw = query_ollama_json(prompt, system_prompt, task="extraction")
            llm_validated = _validate_invoice_fields(llm_raw)

        # Step 3: Merge — OCR is authoritative for numeric amounts, LLM fills gaps
        ocr_total = ocr_result.get("total_amount") or ocr_result.get("amount", 0.0)
        ocr_tax = ocr_result.get("tax_amount", 0.0)
        ocr_subtotal = ocr_result.get("subtotal", 0.0)
        ocr_vendor = ocr_result.get("vendor", "")

        # Deterministic OCR is authoritative for financial totals
        final_total = ocr_total if ocr_total > 0 else (llm_validated.get("total_amount") or 0.0)
        final_tax = ocr_tax if ocr_tax > 0 else (llm_validated.get("tax_amount") or 0.0)
        final_subtotal = ocr_subtotal if ocr_subtotal > 0 else (llm_validated.get("subtotal") or 0.0)

        # Sanity check: Total must be greater than or equal to tax
        if final_total < final_tax and (ocr_total >= ocr_tax):
            final_total = ocr_total
            final_tax = ocr_tax

        # Mathematical consistency: Total Amount = Subtotal + Tax Amount
        if final_subtotal > 0 and final_tax > 0:
            expected_total = round(final_subtotal + final_tax, 2)
            if abs(final_total - final_subtotal) < 0.01 or final_total < expected_total:
                final_total = expected_total
        elif final_subtotal == 0.0 and final_total > 0 and final_total >= final_tax:
            final_subtotal = round(final_total - final_tax, 2)

        # Prioritize accurate vendor: avoid generic/intermediary strings
        vendor_choice = ocr_vendor
        if (not vendor_choice or vendor_choice == "Unknown Vendor" or "services pvt" in vendor_choice.lower()) and llm_validated.get("vendor_name"):
            vendor_choice = llm_validated.get("vendor_name")
        elif not vendor_choice or vendor_choice == "Unknown Vendor":
            vendor_choice = llm_validated.get("vendor_name") or "Unknown Vendor"

        result = {
            # Primary OCR fields (authoritative)
            "ocr_vendor": ocr_result.get("vendor", ""),
            "ocr_amount": ocr_total,
            "ocr_tax_amount": ocr_tax,
            "ocr_subtotal": ocr_subtotal,
            "ocr_date": ocr_result.get("date", ""),
            "ocr_confidence": ocr_result.get("confidence", 0.0),
            "raw_text_snippet": raw_text[:500],
            "raw_text": ocr_result.get("raw_text") or raw_text,
            # LLM-enhanced fields (validated, supplementary)
            "llm_extracted": llm_validated,
            # Best available values
            "vendor_name": vendor_choice,
            "invoice_number": ocr_result.get("invoice_number") or llm_validated.get("invoice_number", ""),
            "invoice_date": ocr_result.get("date") or llm_validated.get("invoice_date", ""),
            "subtotal": final_subtotal,
            "tax_amount": final_tax,
            "total_amount": final_total,
            "grand_total": final_total,
            "currency": llm_validated.get("currency", "INR"),
            "extraction_method": "ocr+llm" if llm_validated else "ocr_only",
        }
        return result

    except Exception as e:
        raise HTTPException(status_code=500, detail=_safe_error(e))


# ── Phase 2 — Fraud Detection ─────────────────────────────────────────────────

@app.post("/api/analyze/risk", tags=["Fraud"])
def check_fraud_risk(data: RiskRequest):
    """
    Deterministic Isolation Forest anomaly/fraud detection.
    Returns risk_level and findings.
    """
    try:
        return analyze_risk(data.vendor, data.amount, data.historical_amounts)
    except Exception as e:
        raise HTTPException(status_code=500, detail=_safe_error(e))


@app.post("/api/analyze/risk/explain", tags=["Fraud"])
def explain_risk(data: RiskExplainRequest):
    """
    Phase 2 — Full fraud analysis pipeline in one call:
      1. Isolation Forest anomaly detection (authoritative)
      2. Local Qwen3 plain-English explanation

    Qwen NEVER modifies risk_level, findings, or anomaly score.

    Returns:
        risk_level, findings, explanation, vendor, amount, employee_id
    """
    try:
        # Step 1: Run Isolation Forest (authoritative)
        risk_result = analyze_risk(data.vendor, data.amount, data.historical_amounts)

        # Step 2: Qwen explains the result — does not modify it
        explanation = explain_fraud_result(data.vendor, data.amount, risk_result)

        return {
            "success": True,
            "employee_id": data.employee_id,
            "vendor": data.vendor,
            "amount": data.amount,
            "risk_level": risk_result.get("risk_level", "unknown"),
            "findings": risk_result.get("findings", []),
            "explanation": explanation,
            "decision_engine": "IsolationForest",
            "llm_role": "explanation_only",
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=_safe_error(e))


# ── Phase 3 — Bank Reconciliation ────────────────────────────────────────────

@app.post("/api/reconcile/bank", tags=["Reconciliation"])
def reconcile_bank_feed(data: ReconciliationRequest):
    """
    Deterministic TF-IDF + cosine similarity bank reconciliation.
    Returns matched transaction pairs with confidence scores.
    """
    try:
        matches = match_transactions(
            [t.dict() for t in data.transactions],
            [l.dict() for l in data.ledger],
        )
        return {"matches": matches, "total_matched": len(matches)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=_safe_error(e))


@app.post("/api/reconcile/explain", tags=["Reconciliation"])
def reconcile_with_explanation(data: ReconciliationExplainRequest):
    """
    Phase 3 — Full reconciliation pipeline in one call:
      1. TF-IDF + cosine similarity matching (authoritative)
      2. Local Qwen3 explanation for each matched/unmatched transaction

    Qwen NEVER modifies match decisions or confidence scores.

    Returns:
        matches (with per-match explanation), unmatched, summary
    """
    try:
        bank_txns = [t.dict() for t in data.transactions]
        ledger_map = {e.id: e.dict() for e in data.ledger}
        ledger_list = [e.dict() for e in data.ledger]

        # Step 1: TF-IDF matching (authoritative)
        matches = match_transactions(bank_txns, ledger_list)
        matched_txn_ids = {m["transaction_id"] for m in matches}

        # Step 2: Enrich each match with Qwen explanation
        enriched_matches = []
        for match in matches:
            txn_id = match["transaction_id"]
            ledger_id = match["matched_ledger_id"]
            confidence = match["confidence"]

            # Find descriptions
            txn_desc = next((t["description"] for t in bank_txns if t["id"] == txn_id), "")
            ledger_desc = ledger_map.get(ledger_id, {}).get("vendor_or_category", "")

            explanation = explain_reconciliation_result(txn_desc, ledger_desc, confidence, matched=True)

            enriched_matches.append({
                "transaction_id": txn_id,
                "matched_ledger_id": ledger_id,
                "confidence": confidence,
                "bank_description": txn_desc,
                "ledger_description": ledger_desc,
                "explanation": explanation,
            })

        # Step 3: Report unmatched transactions
        unmatched = []
        for txn in bank_txns:
            if txn["id"] not in matched_txn_ids:
                explanation = explain_reconciliation_result(
                    txn["description"], "", 0.0, matched=False
                )
                unmatched.append({
                    "transaction_id": txn["id"],
                    "bank_description": txn["description"],
                    "amount": txn["amount"],
                    "explanation": explanation,
                })

        return {
            "success": True,
            "total_transactions": len(bank_txns),
            "total_matched": len(enriched_matches),
            "total_unmatched": len(unmatched),
            "matches": enriched_matches,
            "unmatched": unmatched,
            "decision_engine": "TF-IDF+CosineSimilarity",
            "llm_role": "explanation_only",
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=_safe_error(e))


# ── Phase 1 — Expense Policy ──────────────────────────────────────────────────

@app.post("/api/analyze/policy", tags=["Policy"])
def check_expense_policy(data: PolicyRequest):
    """
    Deterministic SVM expense policy evaluation.
    Returns violations, risk_level, confidence, status.
    """
    try:
        return evaluate_expense_policy(data.category, data.amount, data.policies)
    except Exception as e:
        raise HTTPException(status_code=500, detail=_safe_error(e))


@app.post("/api/analyze/policy/explain", tags=["Policy"])
def explain_policy(data: PolicyExplainRequest):
    """
    Phase 1 — Full expense policy pipeline in one call:
      1. SVM expense policy evaluation (authoritative)
      2. Local Qwen3 plain-English explanation for the employee

    Qwen NEVER modifies the decision, violations, or confidence score.

    Returns:
        decision (APPROVED/REJECTED/NEEDS_REVIEW), category, confidence,
        risk_level, violations, explanation, employee_id
    """
    try:
        # Step 1: SVM evaluation (authoritative)
        policy_result = evaluate_expense_policy(data.category, data.amount, data.policies)

        # Step 2: Qwen explains the result for the employee
        explanation = explain_expense_result(data.category, data.amount, policy_result)

        status = policy_result.get("status", "unknown")
        decision_map = {
            "approved": "APPROVED",
            "needs_review": "NEEDS_REVIEW",
        }
        decision = decision_map.get(status, "NEEDS_REVIEW")

        return {
            "success": True,
            "employee_id": data.employee_id,
            "description": data.description,
            "category": data.category,
            "amount": data.amount,
            "decision": decision,
            "confidence": policy_result.get("confidence", 0.0),
            "risk_level": policy_result.get("risk_level", "unknown"),
            "violations": policy_result.get("violations", []),
            "explanation": explanation,
            "decision_engine": "SVM+PolicyRules",
            "llm_role": "explanation_only",
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=_safe_error(e))


@app.post("/api/analyze/policy_conflict", tags=["Policy"])
def check_policy_conflict(data: PolicyConflictRequest):
    """
    SVM-based policy conflict detection.
    Checks if a new policy contradicts existing policies.
    """
    try:
        return detect_policy_conflicts(data.new_policy, data.existing_policies)
    except Exception as e:
        raise HTTPException(status_code=500, detail=_safe_error(e))


# ── Phase 5 — Finance Assistant ───────────────────────────────────────────────

@app.post("/api/assistant", tags=["Assistant"])
def finance_assistant(data: AssistantRequest):
    """
    Phase 5 — Local Qwen3 finance assistant.

    Safety boundaries (enforced in system prompt):
    ✓ Explain ML/rule results
    ✓ Summarise supplied application data
    ✓ Answer general finance questions
    ✗ Cannot change transaction amounts
    ✗ Cannot modify fraud scores or policy thresholds
    ✗ Cannot approve or reject transactions
    ✗ Cannot override SVM/Isolation Forest/TF-IDF decisions
    ✗ Cannot perform financial calculations the backend can do deterministically

    No data is sent to any external API.
    """
    try:
        system_prompt = (
            "You are Talfyn AI's local finance assistant, running entirely on this machine. "
            "You help finance teams understand results from the Talfyn AI system.\n\n"
            "You MUST follow these rules:\n"
            "1. Only use information explicitly provided in the context or question.\n"
            "2. Never invent financial values, amounts, or transaction details.\n"
            "3. Never approve or reject financial transactions — that is the ML system's role.\n"
            "4. Never modify fraud risk scores, policy decisions, or reconciliation results.\n"
            "5. If you don't have enough information, say so clearly.\n"
            "6. Keep responses professional, concise and factual.\n"
            "7. Do not speculate about financial figures not present in the data."
        )
        context_section = f"Application Data:\n{data.context}\n\n" if data.context else ""
        full_prompt = f"{context_section}Question: {data.question}"

        response = query_ollama(full_prompt, system_prompt, task="assistant")

        if response.startswith("[Ollama Unavailable]"):
            return {
                "success": False,
                "answer": "The AI assistant is currently unavailable. Core financial operations continue to work normally.",
                "ollama_available": False,
            }

        return {
            "success": True,
            "answer": response,
            "ollama_available": True,
            "note": "This response is for informational purposes only and does not constitute a financial decision.",
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=_safe_error(e))


# ── Legacy explain-only endpoints (backward compatible) ───────────────────────

@app.post("/api/analyze/risk/explain/legacy", tags=["Legacy"])
def explain_risk_legacy(data: FraudExplainRequest):
    """Legacy: explain a pre-computed fraud result (use /api/analyze/risk/explain instead)."""
    try:
        explanation = explain_fraud_result(data.vendor, data.amount, data.risk_result)
        return {"explanation": explanation}
    except Exception as e:
        raise HTTPException(status_code=500, detail=_safe_error(e))


@app.post("/api/reconcile/explain/legacy", tags=["Legacy"])
def explain_reconciliation_legacy(data: LegacyReconciliationExplainRequest):
    """Legacy: explain a pre-computed reconciliation result."""
    try:
        explanation = explain_reconciliation_result(
            data.txn_description, data.ledger_description,
            data.confidence, data.matched,
        )
        return {"explanation": explanation}
    except Exception as e:
        raise HTTPException(status_code=500, detail=_safe_error(e))


@app.post("/api/analyze/policy/explain/legacy", tags=["Legacy"])
def explain_policy_legacy(data: ExpenseExplainRequest):
    """Legacy: explain a pre-computed policy result (use /api/analyze/policy/explain instead)."""
    try:
        explanation = explain_expense_result(data.category, data.amount, data.policy_result)
        return {"explanation": explanation}
    except Exception as e:
        raise HTTPException(status_code=500, detail=_safe_error(e))


# ── Entry point ───────────────────────────────────────────────────────────────

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
