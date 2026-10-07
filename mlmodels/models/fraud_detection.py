import numpy as np
from sklearn.ensemble import IsolationForest

def analyze_risk(vendor: str, amount: float, historical_amounts: list):
    """
    Uses Isolation Forest to detect if an amount is highly anomalous 
    compared to the historical amounts for this specific vendor or category.
    """
    
    # If not enough history, we fallback to heuristic rules
    if len(historical_amounts) < 5:
        if amount > 10000:
            return {
                "risk_level": "high",
                "findings": [{"title": "Unusually High Amount", "description": "Amount is very high and there is no historical baseline.", "severity": "high"}]
            }
        return {
            "risk_level": "low",
            "findings": []
        }
        
    # Prepare data for Isolation Forest
    # We append the current amount to the historical array to score it
    data = np.array(historical_amounts + [amount]).reshape(-1, 1)
    
    # Fit the model
    # contamination represents the proportion of outliers in the data set
    model = IsolationForest(contamination=0.1, random_state=42)
    model.fit(data)
    
    # Predict (-1 is outlier, 1 is inlier)
    predictions = model.predict(data)
    
    # The last element is our current amount
    is_outlier = predictions[-1] == -1
    
    findings = []
    risk_level = "low"
    
    if is_outlier:
        risk_level = "high"
        avg_hist = sum(historical_amounts) / len(historical_amounts)
        findings.append({
            "title": "Anomalous Amount Detected by ML",
            "description": f"The amount {amount} deviates significantly from the historical average of {avg_hist:.2f}.",
            "severity": "high"
        })
        
    return {
        "risk_level": risk_level,
        "findings": findings
    }


# ---------------------------------------------------------------------------
# Ollama Explanation Layer (does NOT modify the fraud score)
# ---------------------------------------------------------------------------

def explain_fraud_result(vendor: str, amount: float, risk_result: dict) -> str:
    """
    Uses the local Ollama LLM to generate a human-readable explanation
    of the Isolation Forest fraud detection result.

    IMPORTANT: This function ONLY explains the result. It does NOT alter
    the risk_level, anomaly score, or any financial decision.

    Args:
        vendor      : Vendor/category name
        amount      : Transaction amount
        risk_result : Output dict from analyze_risk()

    Returns:
        A plain-English explanation string, or a fallback message if
        Ollama is unavailable.
    """
    try:
        from models.ollama_client import query_ollama
    except ImportError:
        return "Explanation service unavailable (ollama_client not found)."

    risk_level = risk_result.get("risk_level", "unknown")
    findings = risk_result.get("findings", [])
    finding_texts = "; ".join([f.get("description", "") for f in findings]) or "No specific anomalies detected."

    system_prompt = (
        "You are a finance risk explainer for Talfyn AI. "
        "Your job is to explain ML fraud detection results to finance teams in plain English. "
        "You must NOT modify any financial figures, risk scores, or decisions. "
        "Keep your explanation concise (2-4 sentences)."
    )

    prompt = (
        f"A transaction from vendor '{vendor}' for the amount ₹{amount} was analyzed "
        f"by an Isolation Forest anomaly detection model.\n"
        f"Result: Risk Level = {risk_level.upper()}\n"
        f"Findings: {finding_texts}\n\n"
        "Please explain this result to a finance manager in plain English."
    )

    explanation = query_ollama(prompt, system_prompt)

    if explanation.startswith("[Ollama Unavailable]"):
        # Graceful fallback — core result is unaffected
        if risk_level == "high":
            return f"High risk flagged: {finding_texts}"
        return "Transaction appears to be within normal spending patterns."

    return explanation

