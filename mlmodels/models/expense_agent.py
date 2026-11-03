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
    category_lower = category.lower()

    # Step 1: Scan for specific policy limits matching this category
    matched_specific_policy = False
    for policy in policies:
        limit_val = _extract_limit(policy)
        policy_lower = policy.lower()
        
        # Check semantic match or keyword containment
        is_match = False
        similarity = 0.0
        
        if policy_classifier is not None:
            probs = policy_classifier.predict_proba([policy])[0]
            pred_idx = np.argmax(probs)
            pred_category = policy_classifier.classes_[pred_idx]
            similarity = probs[pred_idx]
            if pred_category == category_lower and similarity > 0.4:
                is_match = True
        
        if not is_match and (category_lower in policy_lower or any(word in policy_lower for word in category_lower.split() if len(word) > 3)):
            is_match = True
            similarity = 1.0

        if is_match and limit_val is not None:
            matched_specific_policy = True
            if amount > limit_val:
                violations.append(f"Violates policy: '{policy}'. Amount ₹{amount} exceeds NLP-extracted limit of ₹{limit_val} (Model Confidence: {similarity*100:.1f}%).")
                risk_level = "high"
            break  # Matched the primary category policy

    # Step 2: Only apply global fallback if no specific policy limit was found for this category
    if not matched_specific_policy and amount > 10000:
        violations.append(f"Amount of ₹{amount} exceeds standard maximum company limit of ₹10,000.")
        risk_level = "medium"
        confidence = 0.98

    return {
        "violations": violations,
        "risk_level": risk_level,
        "confidence": confidence,
        "status": "needs_review" if len(violations) > 0 else "approved"
    }


# ---------------------------------------------------------------------------
# Ollama Explanation Layer (does NOT modify SVM classification output)
# ---------------------------------------------------------------------------

def explain_expense_result(category: str, amount: float, policy_result: dict) -> str:
    """
    Uses the local Ollama LLM to generate a human-readable explanation
    of the SVM expense policy evaluation result.

    IMPORTANT: This function ONLY explains the result. It does NOT alter
    the violations list, risk_level, confidence, or approval status.

    Args:
        category      : Expense category (e.g. 'lunch', 'travel')
        amount        : Submitted expense amount
        policy_result : Output dict from evaluate_expense_policy()

    Returns:
        A plain-English explanation string, or a fallback if Ollama is unavailable.
    """
    try:
        from models.ollama_client import query_ollama
    except ImportError:
        return "Explanation service unavailable (ollama_client not found)."

    status = policy_result.get("status", "unknown")
    risk_level = policy_result.get("risk_level", "unknown")
    violations = policy_result.get("violations", [])
    confidence = policy_result.get("confidence", 0.0)
    violation_text = " | ".join(violations) if violations else "None"

    system_prompt = (
        "You are a finance compliance explainer for Talfyn AI. "
        "Your job is to explain expense policy evaluation results to employees in plain, professional English. "
        "You must NOT modify any financial figures, policy thresholds, or approval decisions. "
        "Keep your explanation concise (2-4 sentences)."
    )

    prompt = (
        f"An employee submitted an expense for the category '{category}' with an amount of ₹{amount}.\n"
        f"The SVM policy classifier evaluated the submission:\n"
        f"Status: {status.upper()}\n"
        f"Risk Level: {risk_level.upper()}\n"
        f"Model Confidence: {confidence * 100:.1f}%\n"
        f"Policy Violations: {violation_text}\n\n"
        "Please explain this result to the employee in plain English."
    )

    explanation = query_ollama(prompt, system_prompt)

    if explanation.startswith("[Ollama Unavailable]"):
        if status == "approved":
            return f"Your expense of ₹{amount} for '{category}' has been approved."
        return f"Your expense of ₹{amount} for '{category}' requires review. Violations: {violation_text}"

    return explanation
