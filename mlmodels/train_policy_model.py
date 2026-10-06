import os
import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import SVC
from sklearn.pipeline import make_pipeline

def train_and_save_model():
    print("Initializing training dataset...")
    
    # Synthetic dataset covering various ways employees and admins phrase rules
    data = [
        # Lunch / Meals
        ("Employees are allowed to spend maximum of 200 per day", "lunch"),
        ("basically our organization will be providing only maximum of 100 rupees for a person for his lunch", "lunch"),
        ("meal allowance is capped at 500", "lunch"),
        ("food expenses should not exceed 300", "lunch"),
        ("daily lunch limit is set to 250", "lunch"),
        ("you can expense up to 400 for dinner or lunch", "lunch"),
        
        # Travel / Flights
        ("flights must be booked under 10000", "travel"),
        ("travel allowance for domestic is 5000", "travel"),
        ("airfare is capped at 15000 per round trip", "travel"),
        ("employees travelling can spend 8000 on tickets", "travel"),
        
        # Hotel / Accommodation
        ("hotel stay is limited to 3000 per night", "accommodation"),
        ("accommodation budget is 4000 max", "accommodation"),
        ("you can book lodging up to 2500", "accommodation"),
        ("rooms must not cost more than 5000", "accommodation"),
        
        # Office Supplies
        ("office supplies are limited to 1000", "supplies"),
        ("you can buy stationery up to 500", "supplies"),
        ("equipment budget is 2000", "supplies"),
        ("reimbursement for desk accessories max 800", "supplies")
    ]
    
    X, y = zip(*data)
    
    print("Training SVM Model with TF-IDF Vectorization...")
    # Using Support Vector Machine (SVC) with probability=True for confidence scores
    model = make_pipeline(TfidfVectorizer(stop_words='english', ngram_range=(1, 2)), SVC(kernel='linear', probability=True))
    
    # Fine-tuning the model on the data
    model.fit(X, y)
    
    print("Model training complete. Saving weights...")
    
    # Ensure directory exists
    os.makedirs('models/saved_models', exist_ok=True)
    joblib.dump(model, 'models/saved_models/policy_classifier.pkl')
    
    print("Model saved successfully to models/saved_models/policy_classifier.pkl")

if __name__ == "__main__":
    train_and_save_model()
