from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

def match_transactions(bank_transactions: list, ledger_entries: list):
    """
    Matches Bank Transactions to Ledger Entries (Invoices/Expenses).
    Rules:
    1. The Amounts must match exactly (or within a very small tolerance).
    2. Uses TF-IDF + Cosine Similarity on the descriptions/vendor names to ensure the text context aligns.
    """
    
    matches = []
    
    if not bank_transactions or not ledger_entries:
        return matches

    # Create vectorizers for text matching (word bi-grams + character n-grams for abbreviations)
    vectorizer_word = TfidfVectorizer(ngram_range=(1, 2), token_pattern=r'(?u)\b\w+\b')
    vectorizer_char = TfidfVectorizer(analyzer='char_wb', ngram_range=(3, 4))
    
    for txn in bank_transactions:
        best_match = None
        best_score = 0.0
        
        for entry in ledger_entries:
            # Rule 1: Amount exact match (or within tolerance)
            if abs(txn['amount'] - entry['amount']) < 0.05:
                
                # Rule 2: Text matching using hybrid word + character TF-IDF
                texts = [txn['description'], entry['vendor_or_category']]
                try:
                    m_word = vectorizer_word.fit_transform(texts)
                    sim_word = cosine_similarity(m_word[0:1], m_word[1:2])[0][0]
                except Exception:
                    sim_word = 0.0

                try:
                    m_char = vectorizer_char.fit_transform(texts)
                    sim_char = cosine_similarity(m_char[0:1], m_char[1:2])[0][0]
                except Exception:
                    sim_char = 0.0

                similarity = max(sim_word, sim_char)
                
                # We give a base score for matching the amount precisely, and boost it if text matches
                confidence = 0.60 + (similarity * 0.40)
                
                if confidence > best_score and confidence >= 0.65:
                    best_score = confidence
                    best_match = entry['id']
                    
        if best_match:
            matches.append({
                "transaction_id": txn['id'],
                "matched_ledger_id": best_match,
                "confidence": round(best_score, 2)
            })
            
    return matches


# ---------------------------------------------------------------------------
# Ollama Explanation Layer (does NOT modify match results)
# ---------------------------------------------------------------------------

def explain_reconciliation_result(txn_description: str, ledger_description: str, confidence: float, matched: bool) -> str:
    """
    Uses the local Ollama LLM to generate a human-readable explanation
    of a bank reconciliation match/no-match result.

    IMPORTANT: This function ONLY explains the result. It does NOT
    alter the confidence score, match decision, or any financial record.

    Args:
        txn_description    : Bank transaction description
        ledger_description : Matched ledger entry description
        confidence         : Confidence score from TF-IDF cosine similarity
        matched            : Whether a match was found

    Returns:
        A plain-English explanation string, or a fallback if Ollama is unavailable.
    """
    try:
        from models.ollama_client import query_ollama
    except ImportError:
        return "Explanation service unavailable (ollama_client not found)."

    system_prompt = (
        "You are a bank reconciliation explainer for Talfyn AI. "
        "Your job is to explain why a bank transaction was matched or not matched "
        "to a ledger entry, based on TF-IDF cosine similarity results. "
        "You must NOT modify any financial figures, scores, or decisions. "
        "Keep your explanation concise (2-3 sentences)."
    )

    status = "matched" if matched else "not matched"
    prompt = (
        f"A bank transaction was analyzed for reconciliation:\n"
        f"Bank Description: '{txn_description}'\n"
        f"Ledger Entry: '{ledger_description}'\n"
        f"Similarity Confidence: {confidence * 100:.1f}%\n"
        f"Result: {status.upper()}\n\n"
        "Please explain this reconciliation result to a finance team in plain English."
    )

    explanation = query_ollama(prompt, system_prompt)

    if explanation.startswith("[Ollama Unavailable]"):
        if matched:
            return f"Transaction matched with {confidence * 100:.1f}% confidence based on description similarity and exact amount match."
        return "No matching ledger entry found for this bank transaction."

    return explanation

