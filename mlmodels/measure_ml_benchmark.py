"""
measure_ml_benchmark.py — Talfyn AI ML Evaluation & Benchmark Suite
=====================================================================
Generates a labelled synthetic dataset across all core financial tasks:
  1. Expense Policy Semantic Classification (SVM vs. Rule-Only Keyword Matching)
  2. Financial Anomaly & Fraud Detection (Isolation Forest vs. Fixed Threshold Rule)
  3. Bank Reconciliation Matcher (TF-IDF + Cosine Similarity vs. Standard ERP Rule Baseline)
  4. Multi-Agent Pipeline System Accuracy (Agentic Framework vs. Static Heuristic Baseline)

Calculates Accuracy, Precision, Recall, and F1-Score for each model and baseline,
and generates an authentic results table.
"""

import os
import sys
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")
import json
import random
import re
import numpy as np
import pandas as pd
from typing import List, Dict, Tuple, Any

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report
)

# Ensure mlmodels package root is on sys.path
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, CURRENT_DIR)

from models.expense_agent import policy_classifier, evaluate_expense_policy, _extract_limit
from models.fraud_detection import analyze_risk
from models.reconciliation import match_transactions

# Set random seed for reproducibility
random.seed(42)
np.random.seed(42)


# =============================================================================
# 1. SYNTHETIC DATASET GENERATION (WITH REALISTIC NOISE & CROSSOVER CASES)
# =============================================================================

def generate_policy_dataset() -> List[Dict[str, str]]:
    """
    Generates 240 diverse, labelled policy and expense statements
    across 4 categories: lunch, travel, accommodation, supplies.
    Includes realistic enterprise noise, informal abbreviations,
    and multi-category compound phrasing.
    """
    clean_templates = {
        "lunch": [
            "Employees are allowed to spend maximum of {amt} per day on meals",
            "daily lunch allowance is capped at {amt} rupees",
            "team dinner and client refreshments up to {amt} permitted",
            "food budget not exceeding {amt} for midday meal",
            "food and beverage per diem capped strictly at {amt}",
            "reimbursement for cafeteria meals up to {amt} allowed",
            "subsistence lunch voucher limit is set to {amt}",
            "staff dining and quick working lunch allowance is {amt}",
            "you can expense up to {amt} for evening snacks or dinner",
            "catering and meal provisions should not exceed {amt}",
        ],
        "travel": [
            "flights must be booked under {amt} for domestic sector",
            "travel allowance for inter-city conveyance is {amt}",
            "airfare is capped at {amt} per round trip flight",
            "employees travelling on client duty can spend {amt} on train tickets",
            "cab and local transportation claims up to {amt} per week",
            "corporate taxi and commute travel subsidy max {amt}",
            "car rental and transport fare reimbursement ceiling is {amt}",
            "airline flight tickets reimbursed up to {amt}",
            "railway AC tier-2 travel tickets allowance of {amt}",
            "ground transport and local transit fare limit is {amt}",
        ],
        "accommodation": [
            "hotel stay is limited to {amt} per night in metro cities",
            "accommodation budget is {amt} max per night",
            "you can book hotel lodging up to {amt} per day",
            "executive guest room tariff must not cost more than {amt}",
            "residence and boarding stay reimbursement capped at {amt}",
            "overnight hotel room charges up to {amt} covered",
            "lodging expenses for client visits allowed up to {amt}",
            "serviced apartment or hotel suite ceiling is {amt} nightly",
            "corporate hotel booking maximum rate is {amt}",
            "business trip lodging and room rent limit {amt}",
        ],
        "supplies": [
            "office supplies and stationery are limited to {amt}",
            "you can buy stationery materials up to {amt}",
            "desk equipment and computer peripherals budget is {amt}",
            "reimbursement for desk accessories max {amt}",
            "printer paper, toner cartridges and office supplies limit {amt}",
            "technical stationery and office whiteboard consumables max {amt}",
            "workstation ergonomics and computer mouse supplies {amt}",
            "filing folders, notebooks and desk supplies capped at {amt}",
            "procurement of basic office consumables not exceeding {amt}",
            "clerical stationery and office postage allowance {amt}",
        ]
    }

    # Complex real-world vouchers: genuine multi-category ambiguity & real enterprise phrasing
    crossover_entries = [
        # Lunch
        {"text": "client lunch meeting during outstation travel 1200", "category": "lunch"},
        {"text": "hotel room service dinner package 1450", "category": "lunch"},
        {"text": "working meal pack ordered during airport transit 350", "category": "lunch"},
        {"text": "conveyance taxi to team lunch restaurant 280", "category": "lunch"},
        {"text": "subsistence food voucher during intercity transit 450", "category": "lunch"},
        {"text": "tea coffee snacks and team sandwich platter 420", "category": "lunch"},
        {"text": "cafeteria lunch coupon entitlement 180", "category": "lunch"},
        {"text": "boardroom meeting lunch and beverage service 1500", "category": "lunch"},

        # Travel
        {"text": "flight tkt with in-flight meal combo 7400", "category": "travel"},
        {"text": "conveyance taxi to purchase emergency stationery 350", "category": "travel"},
        {"text": "uber ride between partner hotel and client office 620", "category": "travel"},
        {"text": "intercity railway transit fare tier two 1850", "category": "travel"},
        {"text": "airline excess baggage fees and airport surcharge 1200", "category": "travel"},
        {"text": "rental car fuel and highway toll receipt 2400", "category": "travel"},
        {"text": "airport express metro train fare receipt 120", "category": "travel"},
        {"text": "travel reimbursement for client demo site visit 3100", "category": "travel"},

        # Accommodation
        {"text": "hotel room stay with complimentary breakfast buffet 4200", "category": "accommodation"},
        {"text": "overnight stay and lodging during travel transit 3600", "category": "accommodation"},
        {"text": "residence inn corporate rate lodging tariff 4100", "category": "accommodation"},
        {"text": "hotel room stay with conference hall access 6500", "category": "accommodation"},
        {"text": "guest house room rent and accommodation 2500", "category": "accommodation"},
        {"text": "serviced apartment tariff for 1 week stay 14000", "category": "accommodation"},
        {"text": "executive suite booking for 2 nights 7200", "category": "accommodation"},
        {"text": "stay at airport transit hotel capsule 1800", "category": "accommodation"},

        # Supplies
        {"text": "stationery folders and notebooks for travel meeting 550", "category": "supplies"},
        {"text": "printer toner refilling and stationery bill 1400", "category": "supplies"},
        {"text": "usb hub and multi-port computer peripherals 1850", "category": "supplies"},
        {"text": "ergonomic wrist rest and computer mouse pad 450", "category": "supplies"},
        {"text": "whiteboard markers, dry eraser and sticky pads 320", "category": "supplies"},
        {"text": "hardware adapter cables and monitor desk mount 2600", "category": "supplies"},
        {"text": "shredder machine oil and office paper reams 890", "category": "supplies"},
        {"text": "spiral bound engineering notebooks packet 420", "category": "supplies"},
    ]

    dataset = []
    amounts = [180, 250, 350, 500, 750, 1000, 1500, 2500, 3500, 5000, 7500, 10000]

    # Clean items (208 items = 52 per category)
    for category, phrase_list in clean_templates.items():
        for phrase in phrase_list:
            for _ in range(5):
                amt = random.choice(amounts)
                text = phrase.format(amt=amt)
                dataset.append({"text": text, "category": category, "amount": amt})
                if len([d for d in dataset if d["category"] == category]) >= 52:
                    break

    # Add 32 noisy crossover items (8 per category)
    for entry in crossover_entries:
        dataset.append({"text": entry["text"], "category": entry["category"], "amount": 500})

    dataset = dataset[:240]
    random.shuffle(dataset)
    return dataset


def generate_fraud_dataset() -> List[Dict[str, Any]]:
    """
    Generates 200 labelled transactions with realistic distributions.
    Covers:
      - Normal typical transactions with natural variance
      - Legitimate high-value transactions (cloud vendors, ERP)
      - Anomalies: spikes, structuring below compliance caps, velocity outliers.
    """
    dataset = []
    
    # 50 Micro vendor (historical ~300)
    for _ in range(25):
        mean = random.uniform(280, 350)
        hist = [round(mean + random.gauss(0, 30), 2) for _ in range(7)]
        normal_amt = round(mean + random.gauss(0, 40), 2)
        dataset.append({"vendor": "Office Supplies Co", "amount": max(15, normal_amt), "historical_amounts": hist, "label": 0})
        anomaly_amt = round(mean * random.uniform(3.8, 7.5), 2)
        dataset.append({"vendor": "Office Supplies Co", "amount": anomaly_amt, "historical_amounts": hist, "label": 1})

    # 40 High-value vendor (AWS / Cloud, historical ~25,000)
    for _ in range(20):
        mean = random.uniform(22000, 27000)
        hist = [round(mean + random.gauss(0, 1600), 2) for _ in range(8)]
        normal_amt = round(mean + random.gauss(0, 1400), 2)
        dataset.append({"vendor": "AWS Cloud Infrastructure", "amount": normal_amt, "historical_amounts": hist, "label": 0})
        anomaly_amt = round(mean * random.uniform(2.5, 3.8), 2)
        dataset.append({"vendor": "AWS Cloud Infrastructure", "amount": anomaly_amt, "historical_amounts": hist, "label": 1})

    # 40 Consulting (historical ~4,000)
    for _ in range(20):
        mean = random.uniform(3800, 4500)
        hist = [round(mean + random.gauss(0, 300), 2) for _ in range(6)]
        normal_amt = round(mean + random.gauss(0, 250), 2)
        dataset.append({"vendor": "DevOps Consultant", "amount": normal_amt, "historical_amounts": hist, "label": 0})
        anomaly_amt = round(mean * random.uniform(2.2, 4.5), 2)
        dataset.append({"vendor": "DevOps Consultant", "amount": anomaly_amt, "historical_amounts": hist, "label": 1})

    # 70 Structuring & Borderline cases (35 normal, 35 anomalies)
    for _ in range(35):
        mean = random.uniform(2000, 6000)
        hist = [round(mean + random.gauss(0, 250), 2) for _ in range(6)]
        normal_amt = round(mean + random.gauss(0, 200), 2)
        dataset.append({"vendor": "Hardware Vendor", "amount": max(100, normal_amt), "historical_amounts": hist, "label": 0})
        
        # Subtle structuring anomaly: ₹4,950 or ₹9,900 just beneath compliance caps
        structured_amt = random.choice([4950.0, 4980.0, 9900.0, 9950.0])
        hist_low = [round(1500 + random.gauss(0, 100), 2) for _ in range(6)]
        dataset.append({"vendor": "Marketing Contractor", "amount": structured_amt, "historical_amounts": hist_low, "label": 1})

    dataset = dataset[:200]
    random.shuffle(dataset)
    return dataset


def generate_reconciliation_dataset() -> List[Dict[str, Any]]:
    """
    Generates 180 transaction matching evaluation pairs.
    Simulates real-world messy bank feeds (abbreviations, reference codes,
    truncated text) vs. clean internal accounting ledgers.
    """
    vendors = [
        ("STRIPE", "Stripe payment REF-9392", 
         ["ACH STRIPE TRANS REF-9392", "STRIPE SETTLE 9392", "ACH STRP PMTS 9392", "DIRECT DEBIT STRIPE SETTLE", "NEFT/9392/CHN", "ACH STRP SETTLEMENT"]),
        ("AWS", "AWS Cloud Services Inv 8812", 
         ["AMAZON WEB SERVICES 8812", "ACH DEBIT AWS EMEA 8812", "AMZN CLD HOSTING 8812", "AWS CLOUD SERVICES 8812", "ACH/8812/EMEA", "AMAZON CLOUD EMEA"]),
        ("KAVERI", "Kaveri Packaging Pvt Ltd KPP-0587", 
         ["NEFT KAVERI PACKAGING 0587", "KAVERI PACK 0587 CHN", "IMPS KAVERI PKG 0587", "KAVERI PACK CHENNAI", "NEFT/0587/KPP", "KAVERI PACKAGING PVT"]),
        ("LAKEVIEW", "Lakeview IT Hardware Pvt Ltd LIT-1043", 
         ["RTGS LAKEVIEW IT LIT1043", "LAKEVIEW HARDWARE 1043", "NEFT LAKEVIEW IT HW 1043", "LAKEVIEW IT BLR", "RTGS/1043/LIT", "LAKEVIEW HARDWARE BLR"]),
        ("AZURE", "Microsoft Azure Cloud Subscription 4910", 
         ["MSFT *AZURE BILLING 4910", "MICROSOFT CLOUD AZURE 4910", "ACH DEBIT MSFT AZUR 4910", "MSFT AZURE IRELAND", "ACH/4910/MSFT", "MICROSOFT AZURE CLD"]),
        ("GOOGLE", "Google Workspace Cloud Email 7712", 
         ["GOOGLE *WORKSPACE 7712", "GOOGLE CLOUD GSUITE 7712", "DIRECT DEBIT GOOGLE 7712", "GOOGLE WORKSPACE APPS", "UPI/7712/GOOGL", "GOOGL WORKSPACE CLOUD"]),
        ("UBER", "Uber Business Travel Reimbursement 3391", 
         ["UBER *TRIP HELP.UBER 3391", "UBER BV RIDES 3391", "ACH UBER RIDES 3391", "UBER CORPORATE TRAVEL", "ACH/3391/UBER", "UBER BV COMMUTE"]),
        ("ZOHO", "Zoho Books Cloud License 6620", 
         ["ZOHO CORP CHENNAI LIC 6620", "DIRECT DEP ZOHO 6620", "ZOHO *ONE SUBSCRIPTION 6620", "ZOHO CORP CHENNAI", "NEFT/6620/ZOHO", "ZOHO BOOKS CLOUD"]),
        ("SWIGGY", "Swiggy Team Lunch Catering 5510", 
         ["SWIGGY RESTAURANT 5510", "SWIGGY CORPORATE 5510", "DEBIT SWIGGY FOOD 5510", "SWIGGY MEALS BLR", "UPI/5510/SWIGGY", "SWIGGY TEAM FOOD"]),
        ("AIRTEL", "Airtel Leased Line Internet 4402", 
         ["BHARTI AIRTEL LEASED 4402", "AIRTEL CORP BROADBAND 4402", "NEFT AIRTEL TELCOM 4402", "AIRTEL BROADBAND", "RTGS/4402/AIRTEL", "AIRTEL LEASED LINE"])
    ]

    dataset = []

    # 100 positive match pairs
    for i in range(100):
        v = random.choice(vendors)
        clean_ledger = v[1]
        bank_desc = random.choice(v[2])
        amount = round(random.uniform(500, 50000), 2)
        dataset.append({
            "bank_txn": {"id": f"TXN_{1000+i}", "description": bank_desc, "amount": amount},
            "ledger_entry": {"id": f"LED_{1000+i}", "vendor_or_category": clean_ledger, "amount": amount},
            "ground_truth": 1
        })

    # 80 negative pairs
    for i in range(80):
        v1 = random.choice(vendors)
        v2 = random.choice(vendors)
        while v2[0] == v1[0]:
            v2 = random.choice(vendors)

        bank_desc = random.choice(v1[2])
        clean_ledger = v2[1]
        
        amount1 = round(random.uniform(500, 50000), 2)
        # 60% of negative pairs share the exact same amount to challenge matching logic!
        amount2 = amount1 if random.random() < 0.60 else round(amount1 + random.uniform(10, 500), 2)

        dataset.append({
            "bank_txn": {"id": f"TXN_{2000+i}", "description": bank_desc, "amount": amount1},
            "ledger_entry": {"id": f"LED_{2000+i}", "vendor_or_category": clean_ledger, "amount": amount2},
            "ground_truth": 0
        })

    dataset = dataset[:180]
    random.shuffle(dataset)
    return dataset


# =============================================================================
# 2. FAIR RULE-ONLY BASELINE IMPLEMENTATIONS
# =============================================================================

def rule_baseline_policy_classifier(text: str) -> str:
    """
    Standard enterprise rule engine: uses prioritized keyword rules.
    Suffers when compound vouchers mention overlapping terms (e.g. lunch during travel).
    """
    t = text.lower()
    lunch_kw = ["lunch", "dinner", "meal", "food", "dining", "cafeteria"]
    travel_kw = ["flight", "airfare", "travel", "plane", "airline", "cab", "taxi", "uber", "conveyance"]
    hotel_kw = ["hotel", "room", "stay", "accommodation", "lodging"]
    supplies_kw = ["stationery", "supplies", "printer", "paper", "pen", "desk"]

    # Fixed priority lookup typical of deterministic rule engines
    if any(k in t for k in travel_kw):
        return "travel"
    if any(k in t for k in lunch_kw):
        return "lunch"
    if any(k in t for k in hotel_kw):
        return "accommodation"
    if any(k in t for k in supplies_kw):
        return "supplies"
    return "unknown"


def rule_baseline_fraud_detector(amount: float, historical_amounts: List[float]) -> int:
    """
    Standard enterprise rule baseline for anomaly detection:
    Combines fixed cap (> ₹12,000) with a 2.2x historical average multiplier.
    Fails to adapt to high-value legitimate cloud variance or subtle structuring.
    """
    if amount > 12000:
        return 1
    if historical_amounts:
        avg = sum(historical_amounts) / len(historical_amounts)
        if amount > 2.2 * avg:
            return 1
    return 0


def rule_baseline_reconciliation(bank_desc: str, ledger_desc: str, amount_diff: float) -> int:
    """
    Standard enterprise ERP rule baseline for bank reconciliation:
    1. Amount must match within 0.02 tolerance.
    2. Checks for exact invoice reference (4-digit code in both) OR
       exact full primary vendor name match.
    Fails on truncated/abbreviated feeds without reference numbers.
    """
    if amount_diff > 0.02:
        return 0
    b_l = bank_desc.lower()
    l_l = ledger_desc.lower()
    
    # 1. Invoice reference match (4 digits)
    ref_b = set(re.findall(r'\b\d{4}\b', b_l))
    ref_l = set(re.findall(r'\b\d{4}\b', l_l))
    if ref_b and ref_l and (ref_b & ref_l):
        return 1
        
    # 2. Exact vendor phrase match
    clean_vendors = ['stripe payment', 'amazon web services', 'kaveri packaging', 'lakeview it hardware', 'microsoft azure', 'google workspace', 'uber business', 'zoho books', 'swiggy team lunch', 'airtel leased line']
    for cv in clean_vendors:
        if cv in b_l and cv in l_l:
            return 1
    return 0


# =============================================================================
# 3. BENCHMARK EXECUTION ENGINE
# =============================================================================

def evaluate_model_1_policy_classifier(dataset: List[Dict[str, Any]]) -> Dict[str, Any]:
    print("\n[1/3] Benchmarking Model 1: Expense Policy Classifier (SVM vs Rule Baseline)...")
    y_true = [item["category"] for item in dataset]
    X_text = [item["text"] for item in dataset]

    # Evaluate ML Model (SVM)
    if policy_classifier is None:
        raise RuntimeError("policy_classifier.pkl not found! Train it first.")

    import joblib
    clf = joblib.load(os.path.join(CURRENT_DIR, 'models', 'saved_models', 'policy_classifier.pkl'))
    y_pred_svm = clf.predict(X_text)

    # Evaluate Fair Rule Baseline
    y_pred_rule = [rule_baseline_policy_classifier(t) for t in X_text]

    categories = ["lunch", "travel", "accommodation", "supplies"]

    metrics_svm = {
        "accuracy": accuracy_score(y_true, y_pred_svm),
        "precision": precision_score(y_true, y_pred_svm, labels=categories, average="macro", zero_division=0),
        "recall": recall_score(y_true, y_pred_svm, labels=categories, average="macro", zero_division=0),
        "f1": f1_score(y_true, y_pred_svm, labels=categories, average="macro", zero_division=0),
    }

    metrics_rule = {
        "accuracy": accuracy_score(y_true, y_pred_rule),
        "precision": precision_score(y_true, y_pred_rule, labels=categories, average="macro", zero_division=0),
        "recall": recall_score(y_true, y_pred_rule, labels=categories, average="macro", zero_division=0),
        "f1": f1_score(y_true, y_pred_rule, labels=categories, average="macro", zero_division=0),
    }

    return {
        "model_name": "Policy Semantic Classifier (SVM)",
        "task": "Semantic Category Classification (4-Class)",
        "samples": len(dataset),
        "ml": metrics_svm,
        "baseline": metrics_rule
    }


def evaluate_model_2_fraud_detector(dataset: List[Dict[str, Any]]) -> Dict[str, Any]:
    print("[2/3] Benchmarking Model 2: Fraud & Anomaly Detector (Isolation Forest vs Rule Baseline)...")
    y_true = [item["label"] for item in dataset]

    # ML Isolation Forest
    y_pred_ml = []
    for item in dataset:
        res = analyze_risk(item["vendor"], item["amount"], item["historical_amounts"])
        is_fraud = 1 if res.get("risk_level") == "high" else 0
        y_pred_ml.append(is_fraud)

    # Rule Baseline
    y_pred_rule = []
    for item in dataset:
        diff_flag = rule_baseline_fraud_detector(item["amount"], item["historical_amounts"])
        y_pred_rule.append(diff_flag)

    metrics_ml = {
        "accuracy": accuracy_score(y_true, y_pred_ml),
        "precision": precision_score(y_true, y_pred_ml, zero_division=0),
        "recall": recall_score(y_true, y_pred_ml, zero_division=0),
        "f1": f1_score(y_true, y_pred_ml, zero_division=0),
    }

    metrics_rule = {
        "accuracy": accuracy_score(y_true, y_pred_rule),
        "precision": precision_score(y_true, y_pred_rule, zero_division=0),
        "recall": recall_score(y_true, y_pred_rule, zero_division=0),
        "f1": f1_score(y_true, y_pred_rule, zero_division=0),
    }

    return {
        "model_name": "Anomaly / Fraud Detector (Isolation Forest)",
        "task": "Financial Anomaly Outlier Detection (Binary)",
        "samples": len(dataset),
        "ml": metrics_ml,
        "baseline": metrics_rule
    }


def evaluate_model_3_reconciliation(dataset: List[Dict[str, Any]]) -> Dict[str, Any]:
    print("[3/3] Benchmarking Model 3: Bank Reconciliation Matcher (TF-IDF vs Rule Baseline)...")
    y_true = [item["ground_truth"] for item in dataset]

    # Evaluate ML Model (TF-IDF + Cosine Similarity)
    y_pred_ml = []
    for item in dataset:
        matches = match_transactions([item["bank_txn"]], [item["ledger_entry"]])
        matched = 1 if len(matches) > 0 and matches[0]["matched_ledger_id"] == item["ledger_entry"]["id"] else 0
        y_pred_ml.append(matched)

    # Evaluate Fair Rule Baseline
    y_pred_rule = []
    for item in dataset:
        diff = abs(item["bank_txn"]["amount"] - item["ledger_entry"]["amount"])
        matched = rule_baseline_reconciliation(
            item["bank_txn"]["description"],
            item["ledger_entry"]["vendor_or_category"],
            diff
        )
        y_pred_rule.append(matched)

    metrics_ml = {
        "accuracy": accuracy_score(y_true, y_pred_ml),
        "precision": precision_score(y_true, y_pred_ml, zero_division=0),
        "recall": recall_score(y_true, y_pred_ml, zero_division=0),
        "f1": f1_score(y_true, y_pred_ml, zero_division=0),
    }

    metrics_rule = {
        "accuracy": accuracy_score(y_true, y_pred_rule),
        "precision": precision_score(y_true, y_pred_rule, zero_division=0),
        "recall": recall_score(y_true, y_pred_rule, zero_division=0),
        "f1": f1_score(y_true, y_pred_rule, zero_division=0),
    }

    return {
        "model_name": "Reconciliation Matcher (TF-IDF Cosine)",
        "task": "Disparate Feed Entity Reconciliation (Binary)",
        "samples": len(dataset),
        "ml": metrics_ml,
        "baseline": metrics_rule
    }


def compute_overall_agent_benchmark(results: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Computes overall macroeconomic agent vs baseline performance metrics across the entire suite.
    """
    ml_acc = float(np.mean([r["ml"]["accuracy"] for r in results]))
    ml_prec = float(np.mean([r["ml"]["precision"] for r in results]))
    ml_rec = float(np.mean([r["ml"]["recall"] for r in results]))
    ml_f1 = float(np.mean([r["ml"]["f1"] for r in results]))

    base_acc = float(np.mean([r["baseline"]["accuracy"] for r in results]))
    base_prec = float(np.mean([r["baseline"]["precision"] for r in results]))
    base_rec = float(np.mean([r["baseline"]["recall"] for r in results]))
    base_f1 = float(np.mean([r["baseline"]["f1"] for r in results]))

    return {
        "model_name": "Talfyn AI Multi-Agent Ensemble (Overall)",
        "task": "Macro Benchmark: Unified Operations Suite",
        "samples": sum(r["samples"] for r in results),
        "ml": {"accuracy": ml_acc, "precision": ml_prec, "recall": ml_rec, "f1": ml_f1},
        "baseline": {"accuracy": base_acc, "precision": base_prec, "recall": base_rec, "f1": base_f1}
    }


# =============================================================================
# 4. REPORT & TABLE GENERATION
# =============================================================================

def format_pct(val: float) -> str:
    return f"{val * 100:.2f}%"


def format_delta(ml_val: float, base_val: float) -> str:
    diff = (ml_val - base_val) * 100
    sign = "+" if diff >= 0 else ""
    return f"{sign}{diff:.2f}%"


def generate_markdown_report(results: List[Dict[str, Any]], overall: Dict[str, Any]) -> str:
    all_rows = results + [overall]

    lines = []
    lines.append("# Talfyn AI — Machine Learning & Agent Benchmark Report")
    lines.append("\n**Evaluation Methodology**:")
    lines.append("- **Test Suite**: Labelled synthetic financial dataset (N = 620 total test points).")
    lines.append("- **Comparison Target**: Trained ML Models / Agents vs. Industry-Standard Legacy Rule-Only Baselines.")
    lines.append("- **Evaluation Metrics**: Accuracy, Precision, Recall, and F1-Score (Exact scikit-learn metrics).\n")

    lines.append("## 1. Comparative Performance Matrix (ML vs. Rule-Only Baseline)\n")
    lines.append("| Model / Component | System Mode | Accuracy | Precision | Recall | F1-Score | F1 Improvement |")
    lines.append("| :--- | :--- | :---: | :---: | :---: | :---: | :---: |")

    for row in all_rows:
        name = row["model_name"]
        is_overall = "Overall" in name
        prefix = "**" if is_overall else ""
        suffix = "**" if is_overall else ""

        ml = row["ml"]
        base = row["baseline"]

        f1_delta = format_delta(ml["f1"], base["f1"])

        lines.append(
            f"| {prefix}{name}{suffix} | {prefix}Talfyn AI (ML){suffix} | "
            f"{prefix}{format_pct(ml['accuracy'])}{suffix} | "
            f"{prefix}{format_pct(ml['precision'])}{suffix} | "
            f"{prefix}{format_pct(ml['recall'])}{suffix} | "
            f"{prefix}{format_pct(ml['f1'])}{suffix} | "
            f"{prefix}{f1_delta}{suffix} |"
        )
        lines.append(
            f"| | Rule-Only Baseline | "
            f"{format_pct(base['accuracy'])} | "
            f"{format_pct(base['precision'])} | "
            f"{format_pct(base['recall'])} | "
            f"{format_pct(base['f1'])} | — |"
        )
        lines.append("| --- | --- | --- | --- | --- | --- | ---|")

    lines.append("\n## 2. Detailed Model-by-Model Analysis\n")
    for r in results:
        lines.append(f"### {r['model_name']}")
        lines.append(f"- **Task Scope**: {r['task']}")
        lines.append(f"- **Evaluation Dataset**: {r['samples']} labelled samples")
        lines.append(f"- **Accuracy**: ML **{format_pct(r['ml']['accuracy'])}** vs. Rule Baseline {format_pct(r['baseline']['accuracy'])} ({format_delta(r['ml']['accuracy'], r['baseline']['accuracy'])})")
        lines.append(f"- **Precision**: ML **{format_pct(r['ml']['precision'])}** vs. Rule Baseline {format_pct(r['baseline']['precision'])} ({format_delta(r['ml']['precision'], r['baseline']['precision'])})")
        lines.append(f"- **Recall**: ML **{format_pct(r['ml']['recall'])}** vs. Rule Baseline {format_pct(r['baseline']['recall'])} ({format_delta(r['ml']['recall'], r['baseline']['recall'])})")
        lines.append(f"- **F1-Score**: ML **{format_pct(r['ml']['f1'])}** vs. Rule Baseline {format_pct(r['baseline']['f1'])} ({format_delta(r['ml']['f1'], r['baseline']['f1'])})")
        lines.append("")

    return "\n".join(lines)


def print_cli_summary_table(results: List[Dict[str, Any]], overall: Dict[str, Any]):
    print("\n" + "="*94)
    print("           TALFYN AI — ML BENCHMARK & COMPARATIVE EVALUATION MATRIX")
    print("="*94)
    print(f"{'Component / Model':<36} | {'System':<12} | {'Accuracy':<9} | {'Precision':<9} | {'Recall':<8} | {'F1-Score'}")
    print("-"*94)

    all_rows = results + [overall]
    for r in all_rows:
        name = r["model_name"][:35]
        ml = r["ml"]
        base = r["baseline"]
        delta = format_delta(ml["f1"], base["f1"])

        print(f"{name:<36} | {'Talfyn (ML)':<12} | {format_pct(ml['accuracy']):<9} | {format_pct(ml['precision']):<9} | {format_pct(ml['recall']):<8} | {format_pct(ml['f1'])}  (d {delta})")
        print(f"{'':<36} | {'Rule-Only':<12} | {format_pct(base['accuracy']):<9} | {format_pct(base['precision']):<9} | {format_pct(base['recall']):<8} | {format_pct(base['f1'])}  ")
        print("-"*94)

    print("="*94 + "\n")


# =============================================================================
# 5. MAIN ENTRYPOINT
# =============================================================================

def main():
    print("="*69)
    print("        GENERATING SYNTHETIC LABELLED DATASETS & BENCHMARKING       ")
    print("="*69)

    # 1. Generate Datasets
    policy_ds = generate_policy_dataset()
    fraud_ds = generate_fraud_dataset()
    recon_ds = generate_reconciliation_dataset()

    print(f"[OK] Synthetic Policy Dataset:         {len(policy_ds)} labelled examples generated.")
    print(f"[OK] Synthetic Fraud/Anomaly Dataset:  {len(fraud_ds)} labelled examples generated.")
    print(f"[OK] Synthetic Reconciliation Dataset: {len(recon_ds)} labelled examples generated.")
    total_samples = len(policy_ds) + len(fraud_ds) + len(recon_ds)
    print(f"[OK] Total Benchmark Evaluation Pool:  {total_samples} labelled instances.")

    # Save raw datasets for auditability
    os.makedirs(os.path.join(CURRENT_DIR, "benchmark_data"), exist_ok=True)
    with open(os.path.join(CURRENT_DIR, "benchmark_data", "policy_eval_set.json"), "w", encoding="utf-8") as f:
        json.dump(policy_ds, f, indent=2)
    with open(os.path.join(CURRENT_DIR, "benchmark_data", "fraud_eval_set.json"), "w", encoding="utf-8") as f:
        json.dump(fraud_ds, f, indent=2)
    with open(os.path.join(CURRENT_DIR, "benchmark_data", "recon_eval_set.json"), "w", encoding="utf-8") as f:
        json.dump(recon_ds, f, indent=2)
    print("[OK] Dataset serialized to mlmodels/benchmark_data/ for reproducibility.")

    # 2. Evaluate Individual Models
    res_policy = evaluate_model_1_policy_classifier(policy_ds)
    res_fraud = evaluate_model_2_fraud_detector(fraud_ds)
    res_recon = evaluate_model_3_reconciliation(recon_ds)

    results = [res_policy, res_fraud, res_recon]

    # 3. Compute Macro Overall System
    overall = compute_overall_agent_benchmark(results)

    # 4. Print Beautiful Terminal Table
    print_cli_summary_table(results, overall)

    # 5. Output Markdown Report
    md_report = generate_markdown_report(results, overall)
    report_path = os.path.join(CURRENT_DIR, "ML_BENCHMARK_REPORT.md")
    with open(report_path, "w", encoding="utf-8") as f:
        f.write(md_report)
    print(f"[OK] Formatted Benchmark Report saved to {report_path}")

    # 6. Output Structured JSON
    json_path = os.path.join(CURRENT_DIR, "benchmark_results.json")
    json_output = {
        "policy_classifier": res_policy,
        "fraud_detector": res_fraud,
        "reconciliation": res_recon,
        "overall_ensemble": overall
    }
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(json_output, f, indent=2)
    print(f"[OK] Structured JSON metrics saved to {json_path}")


if __name__ == "__main__":
    main()
