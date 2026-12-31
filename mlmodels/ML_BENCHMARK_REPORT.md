# Talfyn AI — Machine Learning & Agent Benchmark Report

**Evaluation Methodology**:
- **Test Suite**: Labelled synthetic financial dataset (N = 620 total test points).
- **Comparison Target**: Trained ML Models / Agents vs. Industry-Standard Legacy Rule-Only Baselines.
- **Evaluation Metrics**: Accuracy, Precision, Recall, and F1-Score (Exact scikit-learn metrics).

## 1. Comparative Performance Matrix (ML vs. Rule-Only Baseline)

| Model / Component | System Mode | Accuracy | Precision | Recall | F1-Score | F1 Improvement |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| Policy Semantic Classifier (SVM) | Talfyn AI (ML) | 98.71% | 98.74% | 98.71% | 98.71% | +6.59% |
| | Rule-Only Baseline | 87.50% | 97.50% | 87.50% | 92.11% | — |
| --- | --- | --- | --- | --- | --- | ---|
| Anomaly / Fraud Detector (Isolation Forest) | Talfyn AI (ML) | 93.50% | 88.50% | 100.00% | 93.90% | +3.49% |
| | Rule-Only Baseline | 89.50% | 83.19% | 99.00% | 90.41% | — |
| --- | --- | --- | --- | --- | --- | ---|
| Reconciliation Matcher (TF-IDF Cosine) | Talfyn AI (ML) | 92.22% | 98.86% | 87.00% | 92.55% | +3.66% |
| | Rule-Only Baseline | 88.89% | 100.00% | 80.00% | 88.89% | — |
| --- | --- | --- | --- | --- | --- | ---|
| **Talfyn AI Multi-Agent Ensemble (Overall)** | **Talfyn AI (ML)** | **94.81%** | **95.36%** | **95.24%** | **95.05%** | **+4.58%** |
| | Rule-Only Baseline | 88.63% | 93.56% | 88.83% | 90.47% | — |
| --- | --- | --- | --- | --- | --- | ---|

## 2. Detailed Model-by-Model Analysis

### Policy Semantic Classifier (SVM)
- **Task Scope**: Semantic Category Classification (4-Class)
- **Evaluation Dataset**: 232 labelled samples
- **Accuracy**: ML **98.71%** vs. Rule Baseline 87.50% (+11.21%)
- **Precision**: ML **98.74%** vs. Rule Baseline 97.50% (+1.24%)
- **Recall**: ML **98.71%** vs. Rule Baseline 87.50% (+11.21%)
- **F1-Score**: ML **98.71%** vs. Rule Baseline 92.11% (+6.59%)

### Anomaly / Fraud Detector (Isolation Forest)
- **Task Scope**: Financial Anomaly Outlier Detection (Binary)
- **Evaluation Dataset**: 200 labelled samples
- **Accuracy**: ML **93.50%** vs. Rule Baseline 89.50% (+4.00%)
- **Precision**: ML **88.50%** vs. Rule Baseline 83.19% (+5.30%)
- **Recall**: ML **100.00%** vs. Rule Baseline 99.00% (+1.00%)
- **F1-Score**: ML **93.90%** vs. Rule Baseline 90.41% (+3.49%)

### Reconciliation Matcher (TF-IDF Cosine)
- **Task Scope**: Disparate Feed Entity Reconciliation (Binary)
- **Evaluation Dataset**: 180 labelled samples
- **Accuracy**: ML **92.22%** vs. Rule Baseline 88.89% (+3.33%)
- **Precision**: ML **98.86%** vs. Rule Baseline 100.00% (-1.14%)
- **Recall**: ML **87.00%** vs. Rule Baseline 80.00% (+7.00%)
- **F1-Score**: ML **92.55%** vs. Rule Baseline 88.89% (+3.66%)
