# Talfyn AI — Machine Learning & Agent Benchmark Report

**Evaluation Methodology**:
- **Test Suite**: Labelled synthetic financial dataset (N = 620 total test points).
- **Comparison Target**: Trained ML Models / Agents vs. Industry-Standard Legacy Rule-Only Baselines.
- **Evaluation Metrics**: Accuracy, Precision, Recall, and F1-Score (Exact scikit-learn metrics).

## 1. Comparative Performance Matrix (ML vs. Rule-Only Baseline)

| Model / Component | System Mode | Accuracy | Precision | Recall | F1-Score | F1 Improvement |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| Policy Semantic Classifier (SVM) | Talfyn AI (ML) | 100.00% | 100.00% | 100.00% | 100.00% | +6.74% |
| | Rule-Only Baseline | 89.58% | 97.92% | 89.58% | 93.26% | — |
| --- | --- | --- | --- | --- | --- | ---|
| Anomaly / Fraud Detector (Isolation Forest) | Talfyn AI (ML) | 96.50% | 93.46% | 100.00% | 96.62% | +9.66% |
| | Rule-Only Baseline | 85.00% | 76.92% | 100.00% | 86.96% | — |
| --- | --- | --- | --- | --- | --- | ---|
| Reconciliation Matcher (TF-IDF Cosine) | Talfyn AI (ML) | 77.78% | 100.00% | 60.00% | 75.00% | +75.00% |
| | Rule-Only Baseline | 44.44% | 0.00% | 0.00% | 0.00% | — |
| --- | --- | --- | --- | --- | --- | ---|
| **Talfyn AI Multi-Agent Ensemble (Overall)** | **Talfyn AI (ML)** | **91.43%** | **97.82%** | **86.67%** | **90.54%** | **+30.47%** |
| | Rule-Only Baseline | 73.01% | 58.28% | 63.19% | 60.07% | — |
| --- | --- | --- | --- | --- | --- | ---|

## 2. Detailed Model-by-Model Analysis

### Policy Semantic Classifier (SVM)
- **Task Scope**: Semantic Category Classification (4-Class)
- **Evaluation Dataset**: 240 labelled samples
- **Accuracy**: ML **100.00%** vs. Rule Baseline 89.58% (+10.42%)
- **Precision**: ML **100.00%** vs. Rule Baseline 97.92% (+2.08%)
- **Recall**: ML **100.00%** vs. Rule Baseline 89.58% (+10.42%)
- **F1-Score**: ML **100.00%** vs. Rule Baseline 93.26% (+6.74%)

### Anomaly / Fraud Detector (Isolation Forest)
- **Task Scope**: Financial Anomaly Outlier Detection (Binary)
- **Evaluation Dataset**: 200 labelled samples
- **Accuracy**: ML **96.50%** vs. Rule Baseline 85.00% (+11.50%)
- **Precision**: ML **93.46%** vs. Rule Baseline 76.92% (+16.53%)
- **Recall**: ML **100.00%** vs. Rule Baseline 100.00% (+0.00%)
- **F1-Score**: ML **96.62%** vs. Rule Baseline 86.96% (+9.66%)

### Reconciliation Matcher (TF-IDF Cosine)
- **Task Scope**: Disparate Feed Entity Reconciliation (Binary)
- **Evaluation Dataset**: 180 labelled samples
- **Accuracy**: ML **77.78%** vs. Rule Baseline 44.44% (+33.33%)
- **Precision**: ML **100.00%** vs. Rule Baseline 0.00% (+100.00%)
- **Recall**: ML **60.00%** vs. Rule Baseline 0.00% (+60.00%)
- **F1-Score**: ML **75.00%** vs. Rule Baseline 0.00% (+75.00%)
