from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import uvicorn

# Import ML modules (we will create these next)
from models.extraction import extract_invoice_data
from models.fraud_detection import analyze_risk
from models.reconciliation import match_transactions
from models.expense_agent import evaluate_expense_policy, detect_policy_conflicts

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
    
# ----------------- Endpoints -----------------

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

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
