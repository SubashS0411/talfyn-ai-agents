from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import uvicorn

# Import ML modules
from models.extraction import extract_invoice_data, extract_invoice_data_with_llm
from models.fraud_detection import analyze_risk, explain_fraud_result
from models.reconciliation import match_transactions, explain_reconciliation_result
from models.expense_agent import evaluate_expense_policy, detect_policy_conflicts, explain_expense_result
from models.ollama_client import check_ollama_health, query_ollama

app = FastAPI(title="Talfyn AI Engine", version="1.0.0")

# Allow requests from Node.js backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ----------------- Schemas -----------------
class Transaction(BaseModel):
    id: str
    date: str
    description: str
    amount: float
    type: str

class LedgerEntry(BaseModel):
    id: str
    type: str  # 'Invoice' or 'Expense'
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

class PolicyRequest(BaseModel):
    category: str
    amount: float
    policies: List[str]

class PolicyConflictRequest(BaseModel):
    new_policy: str
    existing_policies: List[str]

class AssistantRequest(BaseModel):
    question: str
    context: Optional[str] = None

class FraudExplainRequest(BaseModel):
    vendor: str
    amount: float
    risk_result: dict

class ReconciliationExplainRequest(BaseModel):
    txn_description: str
    ledger_description: str
    confidence: float
    matched: bool

class ExpenseExplainRequest(BaseModel):
    category: str
    amount: float
    policy_result: dict

# ----------------- Existing Endpoints (UNCHANGED) -----------------

@app.get("/")
def health_check():
    return {"status": "ok", "service": "Talfyn AI Engine Engine"}

@app.post("/api/extract/invoice")
async def process_invoice(file: UploadFile = File(...)):
    """
    Extracts structured data (vendor, date, amount) from an uploaded invoice image/PDF.
    Uses OCR and NER/Regex patterns.
    """
    try:
        content = await file.read()
        extracted_data = extract_invoice_data(content, file.filename)
        return extracted_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/analyze/risk")
def check_fraud_risk(data: RiskRequest):
    """
    Analyzes an invoice/expense for anomalies using Isolation Forest.
    """
    try:
        risk_assessment = analyze_risk(data.vendor, data.amount, data.historical_amounts)
        return risk_assessment
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/reconcile/bank")
def reconcile_bank_feed(data: ReconciliationRequest):
    """
    Matches bank transactions to ledger entries using TF-IDF and Cosine Similarity.
    """
    try:
        matches = match_transactions(
            [t.dict() for t in data.transactions], 
            [l.dict() for l in data.ledger]
        )
        return {"matches": matches}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/analyze/policy")
def check_expense_policy(data: PolicyRequest):
    """
    Evaluates an expense against company policies using NLP.
    """
    try:
        evaluation = evaluate_expense_policy(data.category, data.amount, data.policies)
        return evaluation
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/analyze/policy_conflict")
def check_policy_conflict(data: PolicyConflictRequest):
    """
    Evaluates a newly proposed policy against existing policies to detect logical conflicts.
    """
    try:
        conflict_result = detect_policy_conflicts(data.new_policy, data.existing_policies)
        return conflict_result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ----------------- Ollama / LLM Endpoints (NEW) -----------------

@app.get("/api/ollama/health")
def ollama_health():
    """
    Checks if the local Ollama server is running and the configured model is available.
    No financial data is sent to any external API.
    """
    return check_ollama_health()

@app.post("/api/extract/invoice/llm")
async def process_invoice_with_llm(file: UploadFile = File(...)):
    """
    Runs the existing OCR/PDF extraction pipeline THEN uses the local Ollama LLM
    to supplement structured field extraction. OCR result is always authoritative.
    """
    try:
        content = await file.read()
        extracted_data = extract_invoice_data_with_llm(content, file.filename)
        return extracted_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/analyze/risk/explain")
def explain_risk(data: FraudExplainRequest):
    """
    Uses local Ollama to generate a plain-English explanation of a fraud detection result.
    The Isolation Forest risk_level and findings are NOT modified.
    """
    try:
        explanation = explain_fraud_result(data.vendor, data.amount, data.risk_result)
        return {"explanation": explanation}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/reconcile/explain")
def explain_reconciliation(data: ReconciliationExplainRequest):
    """
    Uses local Ollama to explain why a bank transaction was or was not matched to a ledger entry.
    The TF-IDF match decision is NOT modified.
    """
    try:
        explanation = explain_reconciliation_result(
            data.txn_description, data.ledger_description,
            data.confidence, data.matched
        )
        return {"explanation": explanation}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/analyze/policy/explain")
def explain_policy(data: ExpenseExplainRequest):
    """
    Uses local Ollama to explain the SVM expense policy evaluation result in plain English.
    The SVM classification and violations are NOT modified.
    """
    try:
        explanation = explain_expense_result(data.category, data.amount, data.policy_result)
        return {"explanation": explanation}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/assistant")
def finance_assistant(data: AssistantRequest):
    """
    Local finance assistant powered by Ollama/Qwen2.5-Coder.
    Answers general finance-related questions using the local LLM only.
    No financial data is sent to external APIs.
    """
    try:
        system_prompt = (
            "You are Talfyn AI's local finance assistant. "
            "You answer finance-related questions clearly and professionally. "
            "You do NOT make final financial decisions or alter any ML model outputs. "
            "All your responses are for informational and explanatory purposes only. "
            "Keep responses concise and helpful."
        )
        context_prefix = f"Context: {data.context}\n\n" if data.context else ""
        full_prompt = f"{context_prefix}Question: {data.question}"
        response = query_ollama(full_prompt, system_prompt)
        return {"answer": response}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
