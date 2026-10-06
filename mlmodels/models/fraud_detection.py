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
