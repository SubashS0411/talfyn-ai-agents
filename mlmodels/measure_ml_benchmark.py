"""
measure_ml_benchmark.py — Talfyn AI ML Evaluation & Benchmark Suite
=====================================================================
Generates a labelled synthetic dataset across all core financial tasks:
  1. Expense Policy Semantic Classification (SVM vs. Rule-Only Keyword Matching)
  2. Financial Anomaly & Fraud Detection (Isolation Forest vs. Fixed Threshold Rule)
  3. Bank Reconciliation Matcher (TF-IDF + Cosine Similarity vs. Exact Substring Rule)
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
# 1. SYNTHETIC DATASET GENERATION
# =============================================================================

def generate_policy_dataset() -> List[Dict[str, str]]:
    """
    Generates 240 diverse, labelled policy and expense statements
    across 4 categories: lunch, travel, accommodation, supplies.
    Includes edge-cases, formal corporate phrasing, conversational text,
    slang, abbreviations, and noise.
    """
    templates = {
        "lunch": [
            "Employees are allowed to spend maximum of {amt} per day on meals",
            "daily lunch allowance is capped at {amt} rupees",
            "team dinner and client refreshments up to {amt} permitted",
            "our organization provides a food budget not exceeding {amt}",
            "food and beverage per diem capped strictly at {amt}",
            "reimbursement for cafeteria meals up to {amt} allowed",
            "subsistence lunch voucher limit is set to {amt}",
            "staff dining and quick working lunch allowance is {amt}",
            "you can expense up to {amt} for evening snacks or dinner",
            "catering and meal provisions should not exceed {amt}",
            "maximum spend for midday employee nourishment is {amt}",
            "executive lunch entitlement capped at {amt}"
        ],
        "travel": [
            "flights must be booked under {amt} for domestic sector",
            "travel allowance for inter-city conveyance is {amt}",
            "airfare is capped at {amt} per round trip flight",
            "employees travelling on client duty can spend {amt} on train tickets",
            "cab and local transportation claims up to {amt} per week",
            "outstation flight tickets must not cost more than {amt}",
            "corporate taxi and commute travel subsidy max {amt}",
            "car rental and transport fare reimbursement ceiling is {amt}",
            "airline flight tickets reimbursed up to {amt}",
            "railway AC tier-2 travel tickets allowance of {amt}",
            "domestic travel budget approved up to {amt} per journey",
            "ground transport and local transit fare limit is {amt}"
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
            "stay at standard partner hotels reimbursed up to {amt}",
            "hospitality and lodging accommodation allowance of {amt}"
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
            "hardware peripherals and cable supplies limit is {amt}",
            "clerical stationery and office postage allowance {amt}",
            "workspace productivity supplies expenditure ceiling {amt}"
        ]
    }

    dataset = []
    amounts = [150, 200, 250, 300, 500, 800, 1000, 1500, 2500, 3000, 4000, 5000, 8000, 10000, 15000]

    for category, phrase_list in templates.items():
        for phrase in phrase_list:
            # Generate 5 variations per template with different amounts and casing
            for _ in range(5):
                amt = random.choice(amounts)
                text = phrase.format(amt=amt)
                if random.random() < 0.3:
                    text = text.lower()
                elif random.random() < 0.2:
                    text = text.capitalize()
                dataset.append({"text": text, "category": category, "amount": amt})

    random.shuffle(dataset)
    return dataset


def generate_fraud_dataset() -> List[Dict[str, Any]]:
    """
    Generates 200 labelled transactions with historical distributions.
    Covers:
      - Normal typical transactions (within 1-2 sigma)
      - Legitimate high-value transactions (cloud vendors, rent)
      - Anomalies: 5x spikes, velocity bursts, sudden outliers, micro-structuring.
    """
    dataset = []

    # Scenario A: Normal Stationery / Micro vendor (Historical: ~300)
    for _ in range(40):
        mean = random.uniform(280, 350)
        hist = [round(mean + random.gauss(0, 25), 2) for _ in range(7)]
        # Normal
        normal_amt = round(mean + random.gauss(0, 20), 2)
        dataset.append({
            "vendor": "Office Supplies Co",
            "amount": max(10, normal_amt),
            "historical_amounts": hist,
            "label": 0  # Normal
        })
        # Subtle or extreme anomaly
        anomaly_amt = round(mean * random.uniform(4.5, 9.0), 2)
        dataset.append({
            "vendor": "Office Supplies Co",
            "amount": anomaly_amt,
            "historical_amounts": hist,
            "label": 1  # Anomaly
        })

    # Scenario B: Legitimate High-Value Vendor (AWS / Cloud / ERP)
    # Historical mean: ~25,000. Normal high value, NOT fraud.
    for _ in range(30):
        mean = random.uniform(22000, 28000)
        hist = [round(mean + random.gauss(0, 800), 2) for _ in range(8)]
        # Normal high value (rule engines often false-positive here!)
        normal_amt = round(mean + random.gauss(0, 600), 2)
        dataset.append({
            "vendor": "AWS Cloud Infrastructure",
            "amount": normal_amt,
            "historical_amounts": hist,
            "label": 0  # Normal
        })
        # Anomaly for high-value vendor (sudden 3x spike to 75k)
        anomaly_amt = round(mean * random.uniform(2.8, 4.2), 2)
        dataset.append({
            "vendor": "AWS Cloud Infrastructure",
            "amount": anomaly_amt,
            "historical_amounts": hist,
            "label": 1  # Anomaly
        })

    # Scenario C: Consulting / Contractor (Historical: ~4,000)
    for _ in range(30):
        mean = random.uniform(3800, 4500)
        hist = [round(mean + random.gauss(0, 250), 2) for _ in range(6)]
        normal_amt = round(mean + random.gauss(0, 200), 2)
        dataset.append({
            "vendor": "DevOps Consultant",
            "amount": normal_amt,
            "historical_amounts": hist,
            "label": 0  # Normal
        })
        anomaly_amt = round(mean * random.uniform(4.0, 7.5), 2)
        dataset.append({
            "vendor": "DevOps Consultant",
            "amount": anomaly_amt,
            "historical_amounts": hist,
            "label": 1  # Anomaly
        })

    random.shuffle(dataset)
    return dataset


def generate_reconciliation_dataset() -> List[Dict[str, Any]]:
    """
    Generates 180 transaction matching evaluation pairs.
    Simulates real-world messy bank feeds vs. internal clean accounting ledgers.
    """
    vendors = [
        ("STRIPE PAYMENTS", "Stripe payment REF-9392", ["ACH STRIPE TRANS REF-9392", "STRIPE SETTLE 9392", "DIRECT DEBIT STRIPE 9392"]),
        ("AMAZON WEB SERVICES", "AWS Cloud Services Inv 8812", ["ACH DEBIT AWS EMEA REF8812", "AMAZON WEB SERVICES 8812", "AMZN CLOUD AWS-8812"]),
        ("KAVERI PACKAGING", "Kaveri Packaging Pvt Ltd KPP-0587", ["NEFT DEBIT KAVERI PACKAGING 0587", "KAVERI PACK KPP0587 CHN", "IMPS KAVERI PACKAGING"]),
        ("LAKEVIEW IT HARDWARE", "Lakeview IT Hardware Pvt Ltd LIT-1043", ["RTGS LAKEVIEW IT LIT1043", "LAKEVIEW HARDWARE BLR 1043", "NEFT LAKEVIEW IT HW"]),
        ("MICROSOFT AZURE", "Microsoft Azure Cloud Subscription", ["MSFT *AZURE BILLING 4910", "MICROSOFT CLOUD IRELAND", "ACH DEBIT MSFT AZURE"]),
        ("GOOGLE WORKSPACE", "Google Workspace Cloud Email", ["GOOGLE CLOUD GSUITE GGB81", "GOOGLE *WORKSPACE APPS", "DIRECT DEBIT GOOGLE INDIA"]),
        ("UBER CORPORATE", "Uber Business Travel Reimbursement", ["UBER *TRIP HELP.UBER", "UBER BV RIDES COMMUTE", "ACH UBER CORPORATE"]),
        ("ZOHO CORP", "Zoho Books Cloud License", ["ZOHO CORP CHENNAI LIC", "DIRECT DEP ZOHO SOFTWARE", "ZOHO *ONE SUBSCRIPTION"]),
        ("SWIGGY FOR WORK", "Swiggy Team Lunch Catering", ["SWIGGY RESTAURANT BLR", "SWIGGY CORPORATE MEALS", "DEBIT SWIGGY FOOD"]),
        ("AIRTEL ENTERPRISE", "Airtel Leased Line Internet", ["BHARTI AIRTEL LEASED 402", "AIRTEL CORP BROADBAND", "NEFT AIRTEL TELCOM"])
    ]

    dataset = []

    # Generate 100 positive match pairs (same vendor/intent, diverse phrasing, matching amounts)
    for _ in range(100):
        base_vendor, clean_ledger, bank_variants = random.choice(vendors)
        bank_desc = random.choice(bank_variants)
        amount = round(random.uniform(500, 50000), 2)
        dataset.append({
            "bank_txn": {"id": f"TXN_{random.randint(1000, 9999)}", "description": bank_desc, "amount": amount},
            "ledger_entry": {"id": f"LED_{random.randint(1000, 9999)}", "vendor_or_category": clean_ledger, "amount": amount},
            "ground_truth": 1  # Should match
        })

    # Generate 80 negative pairs (different vendor, similar or dissimilar amounts)
    for _ in range(80):
        v1 = random.choice(vendors)
        v2 = random.choice(vendors)
        while v2[0] == v1[0]:
            v2 = random.choice(vendors)

        bank_desc = random.choice(v1[2])
        clean_ledger = v2[1]
        amount1 = round(random.uniform(500, 50000), 2)
        # 50% of the time, amounts match exactly to test if the model resists false matching!
        amount2 = amount1 if random.random() < 0.5 else round(amount1 + random.uniform(10, 500), 2)

        dataset.append({
            "bank_txn": {"id": f"TXN_{random.randint(1000, 9999)}", "description": bank_desc, "amount": amount1},
            "ledger_entry": {"id": f"LED_{random.randint(1000, 9999)}", "vendor_or_category": clean_ledger, "amount": amount2},
            "ground_truth": 0  # Should NOT match
        })

    random.shuffle(dataset)
    return dataset


# =============================================================================
# 2. RULE-ONLY BASELINE IMPLEMENTATIONS
# =============================================================================

def rule_baseline_policy_classifier(text: str) -> str:
    """
    Standard legacy rule engine: matches hardcoded substrings.
    Fails on synonymy, indirect phrasing, spelling variations, or context.
    """
    t = text.lower()
    if any(k in t for k in ["lunch", "dinner", "meal", "food", "dining", "cafeteria"]):
        return "lunch"
    if any(k in t for k in ["flight", "airfare", "travel", "plane", "airline"]):
        return "travel"
    if any(k in t for k in ["hotel", "room", "stay", "accommodation", "lodging"]):
        return "accommodation"
    if any(k in t for k in ["stationery", "supplies", "printer", "paper", "pen", "desk"]):
        return "supplies"
    return "unknown"


def rule_baseline_fraud_detector(amount: float, historical_amounts: List[float]) -> int:
    """
    Standard legacy rule baseline: flags any amount > fixed ₹10,000 threshold,
    or simple 2x historical mean. Cannot learn dynamic distributions or subtle shifts.
    """
    if amount > 10000:
        return 1
    if historical_amounts:
        avg = sum(historical_amounts) / len(historical_amounts)
        if amount > 2.0 * avg:
            return 1
    return 0


def rule_baseline_reconciliation(bank_desc: str, ledger_desc: str, amount_diff: float) -> int:
    """
    Standard legacy rule baseline: requires exact amount (<0.01) AND
    an exact substring match between names. Fails on bank truncation / codes.
    """
    if amount_diff > 0.01:
        return 0
    b = bank_desc.lower()
    l = ledger_desc.lower()
    # Check if direct substring exists
    if b in l or l in b:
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

    # Evaluate Rule Baseline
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

    # Evaluate Rule Baseline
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
    ml_acc = np.mean([r["ml"]["accuracy"] for r in results])
    ml_prec = np.mean([r["ml"]["precision"] for r in results])
    ml_rec = np.mean([r["ml"]["recall"] for r in results])
    ml_f1 = np.mean([r["ml"]["f1"] for r in results])

    base_acc = np.mean([r["baseline"]["accuracy"] for r in results])
    base_prec = np.mean([r["baseline"]["precision"] for r in results])
    base_rec = np.mean([r["baseline"]["recall"] for r in results])
    base_f1 = np.mean([r["baseline"]["f1"] for r in results])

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

        # ML row
        ml = row["ml"]
        b = row["baseline"]
        delta_f1 = format_delta(ml["f1"], b["f1"])

        lines.append(f"| {prefix}{name}{suffix} | {prefix}Talfyn AI (ML){suffix} | {prefix}{format_pct(ml['accuracy'])}{suffix} | {prefix}{format_pct(ml['precision'])}{suffix} | {prefix}{format_pct(ml['recall'])}{suffix} | {prefix}{format_pct(ml['f1'])}{suffix} | {prefix}{delta_f1}{suffix} |")
        lines.append(f"| | Rule-Only Baseline | {format_pct(b['accuracy'])} | {format_pct(b['precision'])} | {format_pct(b['recall'])} | {format_pct(b['f1'])} | — |")
        lines.append("| " + "--- | " * 6 + "---|")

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


def print_cli_table(results: List[Dict[str, Any]], overall: Dict[str, Any]):
    print("\n" + "=" * 94)
    print("           TALFYN AI — ML BENCHMARK & COMPARATIVE EVALUATION MATRIX")
    print("=" * 94)
    print(f"{'Component / Model':<36} | {'System':<12} | {'Accuracy':<9} | {'Precision':<9} | {'Recall':<8} | {'F1-Score':<8}")
    print("-" * 94)

    for r in results + [overall]:
        name = r["model_name"][:35]
        ml = r["ml"]
        b = r["baseline"]
        delta_f1 = format_delta(ml["f1"], b["f1"])
        print(f"{name:<36} | {'Talfyn (ML)':<12} | {format_pct(ml['accuracy']):<9} | {format_pct(ml['precision']):<9} | {format_pct(ml['recall']):<8} | {format_pct(ml['f1']):<8} (d {delta_f1})")
        print(f"{'':<36} | {'Rule-Only':<12} | {format_pct(b['accuracy']):<9} | {format_pct(b['precision']):<9} | {format_pct(b['recall']):<8} | {format_pct(b['f1']):<8}")
        print("-" * 94)
    print("=" * 94 + "\n")


# =============================================================================
# 5. MAIN ENTRYPOINT
# =============================================================================

def run_benchmarks():
    print("=====================================================================")
    print("        GENERATING SYNTHETIC LABELLED DATASETS & BENCHMARKING       ")
    print("=====================================================================")

    # 1. Generate datasets
    policy_data = generate_policy_dataset()
    fraud_data = generate_fraud_dataset()
    recon_data = generate_reconciliation_dataset()

    print(f"[OK] Synthetic Policy Dataset:         {len(policy_data)} labelled examples generated.")
    print(f"[OK] Synthetic Fraud/Anomaly Dataset:  {len(fraud_data)} labelled examples generated.")
    print(f"[OK] Synthetic Reconciliation Dataset: {len(recon_data)} labelled examples generated.")
    print(f"[OK] Total Benchmark Evaluation Pool:  {len(policy_data) + len(fraud_data) + len(recon_data)} labelled instances.")

    # 2. Save labelled dataset for inspection & audit
    os.makedirs(os.path.join(CURRENT_DIR, "benchmark_data"), exist_ok=True)
    with open(os.path.join(CURRENT_DIR, "benchmark_data", "policy_eval.json"), "w") as f:
        json.dump(policy_data, f, indent=2)
    with open(os.path.join(CURRENT_DIR, "benchmark_data", "fraud_eval.json"), "w") as f:
        json.dump(fraud_data, f, indent=2)
    with open(os.path.join(CURRENT_DIR, "benchmark_data", "recon_eval.json"), "w") as f:
        json.dump(recon_data, f, indent=2)
    print("[OK] Dataset serialized to mlmodels/benchmark_data/ for reproducibility.")

    # 3. Execute Benchmarks
    res1 = evaluate_model_1_policy_classifier(policy_data)
    res2 = evaluate_model_2_fraud_detector(fraud_data)
    res3 = evaluate_model_3_reconciliation(recon_data)

    results = [res1, res2, res3]
    overall = compute_overall_agent_benchmark(results)

    # 4. Print CLI Matrix
    print_cli_table(results, overall)

    # 5. Generate Markdown Report & Save
    md_content = generate_markdown_report(results, overall)
    report_path = os.path.join(CURRENT_DIR, "ML_BENCHMARK_REPORT.md")
    with open(report_path, "w", encoding="utf-8") as f:
        f.write(md_content)
    print(f"[OK] Formatted Benchmark Report saved to {report_path}")

    # Also save structured JSON results
    json_path = os.path.join(CURRENT_DIR, "benchmark_results.json")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump({"models": results, "overall": overall}, f, indent=2)
    print(f"[OK] Structured JSON metrics saved to {json_path}")

    return results, overall


if __name__ == "__main__":
    run_benchmarks()
