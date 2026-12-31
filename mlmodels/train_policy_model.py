import os
import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import SVC
from sklearn.pipeline import make_pipeline

def train_and_save_model():
    print("Initializing comprehensive training dataset...")
    
    # Comprehensive synthetic dataset covering various enterprise policy formulations
    data = [
        # Lunch / Meals / Dining
        ("Employees are allowed to spend maximum of 200 per day", "lunch"),
        ("basically our organization will be providing only maximum of 100 rupees for a person for his lunch", "lunch"),
        ("meal allowance is capped at 500", "lunch"),
        ("food expenses should not exceed 300", "lunch"),
        ("daily lunch limit is set to 250", "lunch"),
        ("you can expense up to 400 for dinner or lunch", "lunch"),
        ("team dinner and client refreshments up to 1500 permitted", "lunch"),
        ("our organization provides a food budget not exceeding 350", "lunch"),
        ("food and beverage per diem capped strictly at 600", "lunch"),
        ("reimbursement for cafeteria meals up to 200 allowed", "lunch"),
        ("subsistence lunch voucher limit is set to 250", "lunch"),
        ("staff dining and quick working lunch allowance is 300", "lunch"),
        ("you can expense up to 500 for evening snacks or dinner", "lunch"),
        ("catering and meal provisions should not exceed 450", "lunch"),
        ("maximum spend for midday employee nourishment is 250", "lunch"),
        ("executive lunch entitlement capped at 800", "lunch"),
        ("daily food and refreshments per diem allowance 400", "lunch"),
        ("client lunch and breakfast expenses allowed up to 1200", "lunch"),
        ("working lunch with engineering team capped at 300 per head", "lunch"),
        ("overtime meal subsidy and food claim 250", "lunch"),
        
        # Travel / Flights / Transit / Conveyance
        ("flights must be booked under 10000", "travel"),
        ("travel allowance for domestic is 5000", "travel"),
        ("airfare is capped at 15000 per round trip", "travel"),
        ("employees travelling can spend 8000 on tickets", "travel"),
        ("travel allowance for inter-city conveyance is 2500", "travel"),
        ("employees travelling on client duty can spend 4000 on train tickets", "travel"),
        ("cab and local transportation claims up to 1500 per week", "travel"),
        ("outstation flight tickets must not cost more than 12000", "travel"),
        ("corporate taxi and commute travel subsidy max 1000", "travel"),
        ("car rental and transport fare reimbursement ceiling is 3000", "travel"),
        ("airline flight tickets reimbursed up to 18000", "travel"),
        ("railway AC tier-2 travel tickets allowance of 2500", "travel"),
        ("domestic travel budget approved up to 6000 per journey", "travel"),
        ("ground transport and local transit fare limit is 800", "travel"),
        ("interstate conveyance and flight booking under 9000", "travel"),
        ("rideshare uber taxi fare for client meetings max 1200", "travel"),
        ("metro train and expressway toll travel claim 500", "travel"),
        ("mileage allowance for personal vehicle travel 15 per km", "travel"),
        
        # Hotel / Accommodation / Lodging
        ("hotel stay is limited to 3000 per night", "accommodation"),
        ("accommodation budget is 4000 max", "accommodation"),
        ("you can book lodging up to 2500", "accommodation"),
        ("rooms must not cost more than 5000", "accommodation"),
        ("hotel stay is limited to 3500 per night in metro cities", "accommodation"),
        ("accommodation budget is 4500 max per night", "accommodation"),
        ("you can book hotel lodging up to 3000 per day", "accommodation"),
        ("executive guest room tariff must not cost more than 6000", "accommodation"),
        ("residence and boarding stay reimbursement capped at 4000", "accommodation"),
        ("overnight hotel room charges up to 3500 covered", "accommodation"),
        ("lodging expenses for client visits allowed up to 5000", "accommodation"),
        ("serviced apartment or hotel suite ceiling is 5500 nightly", "accommodation"),
        ("corporate hotel booking maximum rate is 4000", "accommodation"),
        ("business trip lodging and room rent limit 3000", "accommodation"),
        ("stay at standard partner hotels reimbursed up to 3800", "accommodation"),
        ("hospitality and lodging accommodation allowance of 4200", "accommodation"),
        ("guest house overnight stay and room charges max 2800", "accommodation"),
        ("transit lodging and motel accommodation up to 2000", "accommodation"),
        
        # Office Supplies / Stationery / Hardware
        ("office supplies are limited to 1000", "supplies"),
        ("you can buy stationery up to 500", "supplies"),
        ("equipment budget is 2000", "supplies"),
        ("reimbursement for desk accessories max 800", "supplies"),
        ("office supplies and stationery are limited to 1500", "supplies"),
        ("you can buy stationery materials up to 750", "supplies"),
        ("desk equipment and computer peripherals budget is 3000", "supplies"),
        ("reimbursement for desk accessories max 900", "supplies"),
        ("printer paper, toner cartridges and office supplies limit 2000", "supplies"),
        ("technical stationery and office whiteboard consumables max 1200", "supplies"),
        ("workstation ergonomics and computer mouse supplies 1800", "supplies"),
        ("filing folders, notebooks and desk supplies capped at 600", "supplies"),
        ("procurement of basic office consumables not exceeding 1000", "supplies"),
        ("hardware peripherals and cable supplies limit is 2500", "supplies"),
        ("clerical stationery and office postage allowance 400", "supplies"),
        ("workspace productivity supplies expenditure ceiling 1500", "supplies"),
        ("ergonomic keyboard monitor stand and desk stationery 2200", "supplies"),
        ("sticky notes writing pads and marker supplies 350", "supplies")
    ]
    
    X, y = zip(*data)
    
    print(f"Training Linear SVM Model with TF-IDF Vectorization on {len(data)} domain examples...")
    model = make_pipeline(
        TfidfVectorizer(stop_words='english', ngram_range=(1, 2), sublinear_tf=True),
        SVC(kernel='linear', probability=True, C=1.0)
    )
    
    # Train the model
    model.fit(X, y)
    
    print("Model training complete. Saving weights...")
    os.makedirs(os.path.join(os.path.dirname(__file__), 'models', 'saved_models'), exist_ok=True)
    model_path = os.path.join(os.path.dirname(__file__), 'models', 'saved_models', 'policy_classifier.pkl')
    joblib.dump(model, model_path)
    
    print(f"Model saved successfully to {model_path}")

if __name__ == "__main__":
    train_and_save_model()
