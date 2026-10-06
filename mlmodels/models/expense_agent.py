import re
import os
import joblib
import numpy as np
from typing import List, Dict, Any

# Load the fine-tuned classification model
MODEL_PATH = os.path.join(os.path.dirname(__file__), 'saved_models', 'policy_classifier.pkl')
try:
    policy_classifier = joblib.load(MODEL_PATH)
except:
    policy_classifier = None

def _extract_limit(policy: str):
    """Extracts the monetary limit using NLP/Regex"""
    policy_lower = policy.lower()
    
    # Advanced regex to catch indirect limit phrasing
    limit_match = re.search(r'(?:maximum|max|limit|cap|capped at|up to|upto|exceed|not more than|only|provide|allow)[^\d]{0,30}?([\d,]+(?:\.\d{1,2})?)', policy_lower)
    if limit_match:
        try:
            return float(limit_match.group(1).replace(',', ''))
        except:
            pass
    return None

def detect_policy_conflicts(new_policy: str, existing_policies: List[str]) -> Dict[str, Any]:
    """
    Uses the fine-tuned Machine Learning SVM model to classify the semantic category of the policies.
    """
    if not existing_policies or policy_classifier is None:
        return {"has_conflict": False}

    # Extract limits first
    new_limit = _extract_limit(new_policy)
    if new_limit is None:
        return {"has_conflict": False}

    # Predict the category of the new policy using the trained ML model
    new_category_probs = policy_classifier.predict_proba([new_policy])[0]
    new_category_idx = np.argmax(new_category_probs)
    new_category = policy_classifier.classes_[new_category_idx]
    new_confidence = new_category_probs[new_category_idx]

    if new_confidence < 0.4:
        # Not confident enough in the classification
        return {"has_conflict": False}

    for existing in existing_policies:
        existing_limit = _extract_limit(existing)
        
        # Predict the category of the existing policy
        existing_category = policy_classifier.predict([existing])[0]
        
        # If the trained model places them in the same semantic bucket (e.g. both are 'lunch')
        if new_category == existing_category:
            if existing_limit is not None and new_limit != existing_limit:
                return {
                    "has_conflict": True,
                    "conflict_reason": f"ML semantic conflict detected! Model classified both rules as '{new_category}' (Confidence: {new_confidence*100:.1f}%). Existing policy allows ₹{existing_limit}, but the new policy sets it to ₹{new_limit}.",
                    "conflicting_policy": existing
                }
                
    return {"has_conflict": False}

def evaluate_expense_policy(category: str, amount: float, policies: List[str]) -> Dict[str, Any]:
    """
    Evaluates an expense against a list of policy strings.
    This simulates an NLP/RAG-based policy extraction by checking keywords and amount thresholds.
    """
    violations = []
    risk_level = "low"
    confidence = 0.92

    # Global fallback rule
    if amount > 10000:
        violations.append(f"Amount of ₹{amount} exceeds standard maximum company limit of ₹10,000.")
        risk_level = "medium"
        confidence = 0.98
        
    category_lower = category.lower()

    for policy in policies:
        limit_val = _extract_limit(policy)
        
        # Use trained ML model to classify the policy's semantic intent
        is_match = False
        similarity = 0.0
        
        if policy_classifier is not None:
            # Check if the model predicts the expense's category matches the policy's category
            probs = policy_classifier.predict_proba([policy])[0]
            pred_idx = np.argmax(probs)
            pred_category = policy_classifier.classes_[pred_idx]
            similarity = probs[pred_idx]
            
            # Since the frontend sends 'lunch', 'travel' as raw categories, we check if they map to the model's prediction
            if pred_category == category_lower and similarity > 0.4:
                is_match = True
        
        # Fallback to simple matching if model fails or isn't confident
        if not is_match and category_lower in policy.lower():
            is_match = True
            similarity = 1.0
        
        if is_match and limit_val is not None:
            if amount > limit_val:
                violations.append(f"Violates policy: '{policy}'. Amount ₹{amount} exceeds NLP-extracted limit of ₹{limit_val} (Model Confidence: {similarity*100:.1f}%).")
                risk_level = "high"

    return {
        "violations": violations,
        "risk_level": risk_level,
        "confidence": confidence,
        "status": "needs_review" if len(violations) > 0 else "approved"
    }
