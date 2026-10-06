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

    # Create a vectorizer for text matching
    vectorizer = TfidfVectorizer()
    
    for txn in bank_transactions:
        best_match = None
        best_score = 0.0
        
        for entry in ledger_entries:
            # Rule 1: Amount exact match (or within tolerance)
            if abs(txn['amount'] - entry['amount']) < 0.05:
                
                # Rule 2: Text matching
                texts = [txn['description'], entry['vendor_or_category']]
                try:
                    tfidf_matrix = vectorizer.fit_transform(texts)
                    similarity = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0]
                except ValueError:
                    # Occurs if text is completely empty or stop-words only
                    similarity = 0.0
                
                # We give a base score for matching the amount precisely, and boost it if text matches
                confidence = 0.60 + (similarity * 0.40)
                
                if confidence > best_score and confidence >= 0.70:
                    best_score = confidence
                    best_match = entry['id']
                    
        if best_match:
            matches.append({
                "transaction_id": txn['id'],
                "matched_ledger_id": best_match,
                "confidence": round(best_score, 2)
            })
            
    return matches
