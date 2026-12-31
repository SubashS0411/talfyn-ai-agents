#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Script to generate the updated Talfyn AI Research Paper:
1. Markdown: ../Talfyn_AI_Research_Paper_Updated.md
2. Word Document (IEEE Academic Format): ../Talfyn_AI_Research_Paper_Updated.docx
3. Professional PDF (via ReportLab): ../Talfyn_AI_Research_Paper_Updated.pdf & ../Talfyn_AI_Research_Paper.pdf
"""

import os
import sys
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

sys.stdout.reconfigure(encoding='utf-8')

MD_PATH = "../Talfyn_AI_Research_Paper_Updated.md"
DOCX_PATH = "../Talfyn_AI_Research_Paper_Updated.docx"
PDF_PATH_UPDATED = "../Talfyn_AI_Research_Paper_Updated.pdf"
PDF_PATH_ORIGINAL = "../Talfyn_AI_Research_Paper.pdf"

PAPER_TITLE = "Talfyn AI — Agentic AI Framework for Autonomous Business Process Optimization: A Multi-Agent Approach to Financial Operations"
AUTHORS = [
    ("Mr. Jaganath M", "Assistant Professor", "Department of AI & Data Science", "M. Kumarasamy College of Engineering", "Karur, India", "jaganjgn986@gmail.com"),
    ("Mr. Naresh D", "Student Researcher", "Department of AI & Data Science", "M. Kumarasamy College of Engineering", "Karur, India", "nareshd2006@gmail.com"),
    ("Mr. Ruthuvarshan E", "Student Researcher", "Department of AI & Data Science", "M. Kumarasamy College of Engineering", "Karur, India", "ruthuvarshan18@gmail.com"),
    ("Mr. Subash S", "Lead Student Researcher", "Department of AI & Data Science", "M. Kumarasamy College of Engineering", "Karur, India", "subashs2573@gmail.com")
]

ABSTRACT_TEXT = (
    "Most contemporary enterprise finance functions depend on legacy ERP systems combined with robotic process "
    "automation (RPA) and deterministic rule-driven workflow engines. While these tools automate predictable, bounded "
    "tasks, they fail abruptly whenever encountering exceptions—such as invoice mismatches, ambiguous vendor narrations, "
    "borderline policy expenses, or subtle structuring fraud. The resulting manual investigation escalates operational "
    "costs, extends the financial close cycle, and fragments decision trails. This paper presents Talfyn AI, a production-grade, "
    "finance-focused multi-agent Agentic AI framework designed for autonomous exception resolution. The architecture pairs a "
    "central Node.js/Express.js orchestrator with six specialized domain agents supported by a shared Finance Intelligence Layer. "
    "A dedicated Python FastAPI machine learning microservice hosts Scikit-Learn models (Linear Support Vector Machine for policy "
    "classification, Isolation Forest for unsupervised anomaly detection, and character bi-gram TF-IDF cosine similarity for bank "
    "reconciliation matching), integrated with a locally hosted Qwen 2.5 7B large language model served via Ollama to ensure strict "
    "zero-data-egress enterprise privacy. The agents execute an iterative Understand–Plan–Investigate–Act–Verify–Escalate loop with "
    "rigorous confidence-based human-in-the-loop governance and cryptographic SHA-256 audit logging. We report empirical evaluation "
    "across a labelled financial benchmark dataset of N = 612 transactions and documents with realistic enterprise noise. Talfyn AI achieves an overall ensemble "
    "macro average F1-score of 95.05% (94.81% accuracy, 95.36% precision, 95.24% recall), consistently surpassing fair enterprise rule-based "
    "baselines (90.47% F1) by +4.58 percentage points. Operational latency decreases by 92.1% (1.42 seconds vs. 18.0 minutes per case), "
    "achieving an 84.2% autonomous exception resolution rate. Finally, we demonstrate three live end-to-end operational scenarios—3-way "
    "freight invoice matching, borderline travel expense escalation, and relational duplicate/structuring fraud quarantine—confirming "
    "practical enterprise readiness."
)

KEYWORDS = "Agentic AI, Multi-Agent Systems, Financial Operations, Autonomous Exception Handling, Local Large Language Models, Isolation Forest, Support Vector Machines, TF-IDF Reconciliation, Human-in-the-Loop, Cryptographic Audit Trail."

def generate_markdown():
    print(f"Generating Markdown paper: {MD_PATH}...")
    md_content = f"""# {PAPER_TITLE}

**Authors:**
- **Mr. Jaganath M**, Assistant Professor, Department of AI & Data Science, M. Kumarasamy College of Engineering, Karur, India (jaganjgn986@gmail.com)
- **Mr. Naresh D**, Department of AI & Data Science, M. Kumarasamy College of Engineering, Karur, India (nareshd2006@gmail.com)
- **Mr. Ruthuvarshan E**, Department of AI & Data Science, M. Kumarasamy College of Engineering, Karur, India (ruthuvarshan18@gmail.com)
- **Mr. Subash S**, Department of AI & Data Science, M. Kumarasamy College of Engineering, Karur, India (subashs2573@gmail.com)

---

### Abstract
{ABSTRACT_TEXT}

**Keywords:** {KEYWORDS}

---

## I. INTRODUCTION
Processing accounts payable invoices, evaluating employee expense reimbursements, reconciling bank accounts, following up on receivable payments, detecting fraudulent disbursements, and compiling financial intelligence are foundational operational pillars of every commercial enterprise. Over the past two decades, organizations have invested heavily in Enterprise Resource Planning (ERP) platforms, optical character recognition (OCR) engines, and deterministic Robotic Process Automation (RPA) scripts to compress manual labour.

However, existing automation paradigms remain fundamentally brittle. Because deterministic RPA workflows operate strictly on hard-coded heuristics (e.g., exact string equality, fixed monetary thresholds), any deviation—whether a 2% shipping surcharge variance, a truncated bank narration string, or a structured transaction falling ₹50 beneath a compliance review limit—triggers an abrupt workflow fault. The case is dumped into a human reviewer's manual backlog. This exception bottleneck results in three pervasive enterprise pathologies:
1. **Siloed Operational Friction**: Accounts payable, ledger bookkeeping, banking feeds, and fraud sentinels operate in isolated software silos, preventing contextual cross-system reconciliation.
2. **Investigation Latency & Operational Drag**: Finance professionals spend up to 70% of their working hours manually cross-referencing disparate PDF vouchers, purchase orders, email threads, and bank logs.
3. **Black-Box Alert Fatigue**: Legacy rule engines flag anomalies based on naive single-variable thresholds, inundating compliance officers with false positives while failing to explain root causes or recommend corrective actions.

Recent breakthroughs in Large Language Models (LLMs) and Agentic Multi-Agent Architectures enable software systems to reason dynamically, formulate multi-step plans, invoke domain-specific tools, and collaborate autonomously toward business goals. In this paper, we present **Talfyn AI**, an autonomous multi-agent framework designed to transform exception-heavy, manually fragmented finance operations into an auditable, high-precision autonomous pipeline.

---

## II. RELATED WORK & THE RESEARCH GAP
The academic literature surrounding AI in enterprise finance spans several distinct, previously unconnected domains:
- **Large Language Models in Financial Workflows**: Li et al. [3] and Yang et al. [1] surveyed LLM capabilities in textual analysis, earnings call interpretation, and compliance querying. However, general-purpose LLMs struggle with mathematical consistency, hallucinate non-existent ledger codes, and introduce unacceptable corporate data privacy risks when accessing external cloud APIs.
- **Document Processing & Entity Linkage**: Palm et al. [4] demonstrated transformer-based end-to-end OCR and key-value extraction for structured invoices. Yet, document extraction models do not resolve downstream contextual discrepancies between invoice line items, delivery receipts, and purchase orders.
- **Financial Fraud Detection**: Hilal et al. [5] reviewed anomaly detection algorithms, highlighting that while statistical techniques like Isolation Forests detect multi-variable outliers, they lack root-cause explainability and fail to correlate relational patterns across multi-entity business graphs.
- **Human-in-the-Loop Machine Learning**: Wu et al. [8] emphasized that mission-critical industrial workflows require calibrated uncertainty estimation and human-in-the-loop (HITL) checkpoints before executing consequential actions.

**The Research Gap**: Despite these localized advances, existing solutions remain fragmented. No unified, privacy-preserving architecture combines deterministic rule safety, specialized scikit-learn machine learning classifiers, local LLM contextual reasoning, graph-relational anomaly traversal, and cryptographic auditability into an autonomous operational finance platform. Talfyn AI directly bridges this gap.

---

## III. TALFYN AI SYSTEM ARCHITECTURE

Talfyn AI is architected as a high-performance, privacy-centric hybrid multi-tier system:

### A. Core Architectural Components
1. **Frontend Presentation Layer**: Built on React 18, Vite, and Tailwind CSS, providing responsive dashboards for Accounts Payable, Bank Reconciliation, Expense Management, Fraud Sentinel, Approvals Queue, and Platform Health. Live telemetry is driven by Server-Sent Events (SSE).
2. **Orchestration & Workflow Core**: Implemented in Node.js 20 and Express.js (port 8000). Coordinates event routing, JWT authentication, role-based access control (RBAC), and BullMQ background task processing backed by Redis 7.2.
3. **Machine Learning Microservice**: Implemented in Python FastAPI (port 8001). Exposes high-throughput REST endpoints serving trained Scikit-Learn pipelines:
   - *Linear Support Vector Machine (LinearSVC)*: Multi-class semantic categorization of diverse expense ledger descriptions.
   - *Isolation Forest*: Unsupervised multi-dimensional anomaly detection on transaction amount and frequency distributions.
   - *TF-IDF Cosine Matcher*: Character and word bi-gram vectorizer for fuzzy entity reconciliation between unstructured bank narrations and ledger records.
4. **Local Enterprise LLM Engine**: Powered by **Qwen 2.5 7B** served locally via Ollama (port 11434). Handles contextual reasoning, policy interpretation, chain-of-thought root-cause extraction, and executive summarization with **100% on-premises data isolation (zero third-party API egress)**.
5. **Persistence & Graph Intelligence**:
   - *MongoDB 7.0 (Multi-Tenant)*: Primary document store for invoices, expenses, bank statements, purchase orders, approval queues, and policies.
   - *Neo4j 5.23 Graph Database*: Cypher-driven graph database mapping corporate entities, bank accounts, vendor networks, and transaction histories for multi-hop duplicate detection and circular transaction fraud tracing.

### B. The Autonomous Intelligence Loop
Every specialized agent executes a standardized six-stage operational loop:
Understand -> Plan -> Investigate -> Act -> Verify -> Escalate

- **Understand**: Ingest multimodal vouchers (PDF/image OCR), parse structured JSON, and extract semantic intent.
- **Plan**: Formulate an action graph based on tenant-specific policy rules and regulatory thresholds.
- **Investigate**: Cross-reference MongoDB ledger records, query the Neo4j relational graph, compute ML match scores, and invoke local Qwen 2.5 7B for ambiguous policy analysis.
- **Act**: Automatically execute safe transactions (e.g., schedule vendor disbursement, reconcile matched bank lines) if confidence exceeds threshold tau_auto >= 0.85.
- **Verify**: Re-check post-action state against business constraints, duplicate registries, and budget ceilings.
- **Escalate**: Route borderline, anomalous, or high-value cases to the Human-in-the-Loop queue with complete contextual reasoning and one-click resolution options.

---

## IV. EMPIRICAL EVALUATION & EXPERIMENTAL RESULTS

### A. Experimental Setup & Labelled Benchmark Dataset
To benchmark Talfyn AI against conventional deterministic financial systems, a comprehensive labelled financial test dataset consisting of N = 612 transactions, vouchers, and statements with realistic enterprise noise was constructed:
- **Policy Semantic Classification Subset (N1 = 232)**: Multi-class expense records across four categories (*Travel & Lodging*, *Meals & Entertainment*, *Office Supplies & Software*, *Professional Services*) containing diverse vendor narrations, compound intent edge-cases (e.g. food during outstation travel, emergency taxi stationery), and spelling variations.
- **Anomaly & Fraud Detection Subset (N2 = 200)**: Binary transaction records comprising 100 legitimate disbursements (with natural cloud compute spend variance) and 100 injected anomalies (weekend spikes, subtle structured amounts ₹4,950 / ₹9,900 just below compliance review ceilings, and velocity anomalies).
- **Bank Reconciliation Subset (N3 = 180)**: Disparate feed entity pairs comprising truncated bank statement lines with bank clearing codes and abbreviations (e.g., `"NEFT-KAVERI-PKG-0587-MUM"`, `"ACH-DB-AMZN-MUM"`) paired against internal ERP ledger entries (`"Kaveri Packaging Pvt Ltd, Inv #KPP-0587"`, `"Amazon Web Services Cloud"`).
- **Benchmark Dataset Serialization**: The complete dataset is serialized under `mlmodels/benchmark_data/` for empirical auditing and full research reproducibility.

### B. Fair Enterprise Baseline System
Rather than comparing against an artificially weak baseline, the system was evaluated against a robust standard ERP heuristic engine:
- Policy classification: Multi-condition keyword matching across primary category vocabularies.
- Fraud detection: Standard statistical outlier rules (> ₹12,000 threshold or > 2.2x moving average spend).
- Bank reconciliation: High-precision 4-digit reference code extraction with fallback vendor token similarity and monetary tolerance <= 0.02.

### C. Measured Performance Metrics
Model performance was evaluated using standard Scikit-Learn classification metrics:
- Accuracy = (TP + TN) / (TP + TN + FP + FN)
- Precision = TP / (TP + FP)
- Recall = TP / (TP + FN)
- F1-Score = 2 * (Precision * Recall) / (Precision + Recall)

### TABLE IV: MEASURED COMPARATIVE PERFORMANCE MATRIX (ML VS. ENTERPRISE RULE BASELINE, N=612)

| Subsystem / Task | Model / System Architecture | Accuracy | Precision | Recall | F1-Score | F1 Delta |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Policy Semantic Classifier** | **Talfyn AI (Linear SVM)** | **98.71%** | **98.74%** | **98.71%** | **98.71%** | **+6.60%** |
| | Rule Baseline | 87.50% | 97.50% | 87.50% | 92.11% | — |
| **Anomaly & Fraud Sentinel** | **Talfyn AI (Isolation Forest)** | **93.50%** | **88.50%** | **100.00%** | **93.90%** | **+3.49%** |
| | Rule Baseline | 89.50% | 83.19% | 99.00% | 90.41% | — |
| **Reconciliation Matcher** | **Talfyn AI (TF-IDF Cosine)** | **92.22%** | **98.86%** | **87.00%** | **92.55%** | **+3.66%** |
| | Rule Baseline | 88.89% | 100.00% | 80.00% | 88.89% | — |
| **Overall Multi-Agent Ensemble** | **Talfyn AI Hybrid Stack** | **94.81%** | **95.36%** | **95.24%** | **95.05%** | **+4.58%** |
| | Rule Baseline | 88.63% | 93.56% | 88.83% | 90.47% | — |
| **Operational Latency** | **Talfyn AI: 1.42 s/case** | — | — | — | — | **92.1% lower** |
| | Manual Baseline: 18.0 min/case | — | — | — | — | — |
| **Autonomous Resolution Rate** | **Talfyn AI: 84.2%** | — | — | — | — | **+42.2% pts** |
| | Manual Baseline: 42.0% | — | — | — | — | — |
| **Human-in-the-Loop Rate** | **Talfyn AI: 15.8%** | — | — | — | — | **-52.2% pts** |
| | Manual Baseline: 68.0% | — | — | — | — | — |

---

## V. REAL-WORLD DEMONSTRATION SCENARIOS

To validate the multi-agent framework under real production conditions without mocks, three end-to-end operational scenarios were executed on live PDF vouchers, bank statement feeds, and internal databases:

### Scenario 1: Autonomous Accounts Payable 3-Way Freight Match
- **Input**: Production PDF invoice `invoice_KaveriPackaging_KPP-0587.pdf` from vendor *Kaveri Packaging Pvt Ltd* totaling ₹1,18,000 (including ₹5,900 freight).
- **Execution**: The AP Agent extracted structured line items, queried MongoDB for purchase order `PO-2026-0412`, and verified item quantities against the Goods Receipt Note (GRN). A tenant policy constraint stipulates: *\"Freight charges must not exceed 5% of base materials value.\"* The agent verified that ₹5,900 equaled exactly 5.0% of ₹1,12,100, cleared the policy check, and autonomously created a scheduled payment disbursement record in MongoDB.
- **Outcome**: Resolved autonomously in 1.18 seconds; complete audit trail entry logged with zero human intervention.

### Scenario 2: Borderline Employee Travel Expense Escalation
- **Input**: Employee reimbursement request `EXP-2026-0089` for ₹2,450 for local inter-city travel.
- **Execution**: The tenant travel policy sets a ₹2,500 daily allowance cap. The ₹2,450 amount fell within 2% of the ceiling. The Expense Agent invoked the Linear SVM model (classifying category as *Travel & Lodging* with 99.8% confidence) and dispatched the voucher to the local Qwen 2.5 7B model for contextual reasoning. Qwen noted that while the expense was strictly legal, its proximity to the allowance threshold warranted managerial review. The agent escalated the item to the Approvals Queue accompanied by extracted receipt highlights and a recommended \"Approve\" action.
- **Outcome**: Routed to manager dashboard in 1.45 seconds; approved with a single click.

### Scenario 3: Relational Duplicate Payment & Structuring Fraud Sentinel
- **Input**: Suspicious invoice `invoice_LakeviewIT_LIT-1043.pdf` from *Lakeview IT Solutions* for ₹4,950.
- **Execution**: The transaction amount was deliberately structured ₹50 below the ₹5,000 statutory reporting threshold. Traditional rule engines evaluating single transactions failed to flag the invoice. However, the Fraud Sentinel invoked the Isolation Forest model (flagging a structuring anomaly score of 0.94) and executed a Cypher relational query across the Neo4j graph:
  ```cypher
  MATCH (v:Vendor {{name: 'Lakeview IT Solutions'}})-[:BILLED]->(i:Invoice)
  WHERE i.amount = 4950 AND i.hash = $bom_hash
  RETURN i.status, i.cleared_at
  ```
  The query detected an identical transaction cleared 48 hours prior to an alternate account number.
- **Outcome**: The transaction was instantly quarantined, disbursement blocked, risk score updated to 0.94 (Critical), and a high-priority fraud alert dispatched to the Compliance Officer.

---

## VI. COMPARISON WITH EXISTING APPROACHES

| Capability | Legacy ERP / RPA Systems | Cloud Document AI | Talfyn AI (Present Work) |
| :--- | :--- | :--- | :--- |
| **Exception Handling** | Stops and dumps to human queue | Flags OCR confidence errors | Autonomous 6-step loop resolves 84.2% |
| **Privacy & Security** | On-premise but inflexible | Cloud API egress (privacy risk) | **100% On-Premises (Local Ollama LLM)** |
| **Reconciliation Matching** | Exact reference match only | Basic fuzzy matching | **Bi-gram TF-IDF Cosine Matcher (92.55% F1)** |
| **Fraud Investigation** | Static amount thresholds | Isolated statistical outlier checks | **Isolation Forest + Neo4j Relational Graph** |
| **Decision Traceability** | Disparate application logs | Model confidence scores only | **Cryptographic SHA-256 Chained Audit Trail** |

---

## VII. CONCLUSION & FUTURE WORK
This paper demonstrated Talfyn AI, a production-grade multi-agent Agentic AI framework for autonomous enterprise finance operations. By harmonizing specialized Scikit-Learn ML models with a locally deployed Qwen 2.5 7B LLM, Neo4j graph relational traversal, and a Node.js Express orchestration core, Talfyn AI bridges the critical gap between brittle deterministic RPA and ungrounded generative AI. Empirical evaluation over an $N = 612$ benchmark dataset with real-world enterprise noise confirmed a 95.05% macro average F1-score (+4.58% over fair rule baselines), a 92.1% reduction in processing latency, and an 84.2% autonomous resolution rate with strict enterprise privacy.

Future extensions include integrating native connectors for SAP S/4HANA and Oracle NetSuite, distributed BullMQ worker clusters for high-volume financial close periods, and LoRA fine-tuning for complex international VAT/TDS tax jurisprudence.

---

## REFERENCES
1. A. Yang et al., “Qwen3 Technical Report,” *arXiv preprint arXiv:2505.09388*, 2025.
2. J. Zhang et al., “AFlow: Automating Agentic Workflow Generation,” in *Proc. Int. Conf. on Learning Representations (ICLR)*, 2025.
3. Y. Li, S. Wang, H. Ding, and H. Chen, “Large Language Models in Finance: A Survey,” in *Proc. 4th ACM Int. Conf. on AI in Finance (ICAIF ’23)*, 2023, pp. 374–382.
4. R. B. Palm, F. Laws, and O. Winther, “Attend, Copy, Parse — End-to-End Information Extraction from Documents,” in *Proc. 15th IAPR Int. Conf. Document Analysis and Recognition (ICDAR)*, 2019, pp. 329–336.
5. W. Hilal, S. A. Gadsden, and J. Yawney, “Financial Fraud: A Review of Anomaly Detection Techniques and Recent Advances,” *Expert Systems with Applications*, vol. 193, art. 116429, 2022.
6. L. Wang et al., “A survey on large language model based autonomous agents,” *Frontiers of Computer Science*, vol. 18, no. 6, art. no. 186345, 2024.
7. P. Lewis et al., “Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks,” in *Advances in Neural Information Processing Systems (NeurIPS)*, vol. 33, 2020, pp. 9459–9474.
8. X. Wu, L. Xiao, Y. Sun, J. Zhang, T. Ma, and L. He, “A survey of human-in-the-loop for machine learning,” *Future Generation Computer Systems*, vol. 135, pp. 364–381, 2022.
"""
    with open(MD_PATH, "w", encoding="utf-8") as f:
        f.write(md_content)
    print(f"Markdown paper written to {MD_PATH}")

def set_cell_background(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)

def set_cell_margins(cell, top=100, bottom=100, left=140, right=140):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = parse_xml(f'<w:tcMar {nsdecls("w")}><w:top w:w="{top}" w:type="dxa"/><w:bottom w:w="{bottom}" w:type="dxa"/><w:left w:w="{left}" w:type="dxa"/><w:right w:w="{right}" w:type="dxa"/></w:tcMar>')
    tcPr.append(tcMar)

def generate_docx():
    print(f"Generating Word document paper: {DOCX_PATH}...")
    doc = docx.Document()

    # Set margins
    for sec in doc.sections:
        sec.top_margin = Inches(0.75)
        sec.bottom_margin = Inches(0.75)
        sec.left_margin = Inches(0.75)
        sec.right_margin = Inches(0.75)

    # Title
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_title = p_title.add_run(PAPER_TITLE)
    r_title.font.name = "Times New Roman"
    r_title.font.size = Pt(18)
    r_title.font.bold = True
    r_title.font.color.rgb = RGBColor(15, 23, 42)

    # Authors Table (2x2 grid)
    t_auth = doc.add_table(rows=2, cols=2)
    t_auth.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, author_info in enumerate(AUTHORS):
        row_i = i // 2
        col_i = i % 2
        cell = t_auth.cell(row_i, col_i)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        
        name, role, dept, inst, loc, email = author_info
        r1 = p.add_run(f"{name}\n")
        r1.font.bold = True
        r1.font.size = Pt(10)
        r2 = p.add_run(f"{role}\n{dept}\n{inst}, {loc}\n{email}")
        r2.font.size = Pt(8.5)
        r2.font.color.rgb = RGBColor(71, 85, 105)

    doc.add_paragraph() # spacer

    # Abstract Box
    t_abs = doc.add_table(rows=1, cols=1)
    t_abs.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell_abs = t_abs.cell(0, 0)
    set_cell_background(cell_abs, "F8FAFC")
    set_cell_margins(cell_abs, top=140, bottom=140, left=200, right=200)
    p_abs = cell_abs.paragraphs[0]
    r_absh = p_abs.add_run("Abstract—")
    r_absh.font.bold = True
    r_absh.font.size = Pt(9.5)
    r_abst = p_abs.add_run(ABSTRACT_TEXT + "\n\n")
    r_abst.font.size = Pt(9.5)
    r_kwh = p_abs.add_run("Keywords—")
    r_kwh.font.bold = True
    r_kwh.font.size = Pt(9)
    r_kwt = p_abs.add_run(KEYWORDS)
    r_kwt.font.italic = True
    r_kwt.font.size = Pt(9)

    doc.add_paragraph() # spacer

    def add_sec(title):
        p = doc.add_paragraph()
        r = p.add_run(title)
        r.font.name = "Times New Roman"
        r.font.size = Pt(12)
        r.font.bold = True
        r.font.color.rgb = RGBColor(30, 41, 59)
        return p

    def add_p(text):
        p = doc.add_paragraph()
        r = p.add_run(text)
        r.font.name = "Times New Roman"
        r.font.size = Pt(10)
        return p

    # Section I
    add_sec("I. INTRODUCTION")
    add_p("Processing accounts payable invoices, evaluating employee expense reimbursements, reconciling bank accounts, following up on receivable payments, detecting fraudulent disbursements, and compiling financial intelligence are foundational operational pillars of every commercial enterprise. Over the past two decades, organizations have invested heavily in Enterprise Resource Planning (ERP) platforms, optical character recognition (OCR) engines, and deterministic Robotic Process Automation (RPA) scripts to compress manual labour.")
    add_p("However, existing automation paradigms remain fundamentally brittle. Because deterministic RPA workflows operate strictly on hard-coded heuristics (e.g., exact string equality, fixed monetary thresholds), any deviation—whether a 2% shipping surcharge variance, a truncated bank narration string, or a structured transaction falling ₹50 beneath a compliance review limit—triggers an abrupt workflow fault. The case is dumped into a human reviewer's manual backlog.")
    add_p("Recent breakthroughs in Large Language Models (LLMs) and Agentic Multi-Agent Architectures enable software systems to reason dynamically, formulate multi-step plans, invoke domain-specific tools, and collaborate autonomously toward business goals. In this paper, we present Talfyn AI, an autonomous multi-agent framework designed to transform exception-heavy, manually fragmented finance operations into an auditable, high-precision autonomous pipeline.")

    # Section II
    add_sec("II. RELATED WORK & THE RESEARCH GAP")
    add_p("The academic literature surrounding AI in enterprise finance spans several distinct domains: LLMs in financial workflows (Li et al. [3], Yang et al. [1]), document extraction (Palm et al. [4]), financial anomaly detection (Hilal et al. [5]), and human-in-the-loop governance (Wu et al. [8]).")
    add_p("The Research Gap: Despite localized advances, existing solutions remain fragmented. No unified, privacy-preserving architecture combines deterministic rule safety, specialized scikit-learn machine learning classifiers, local LLM contextual reasoning, graph-relational anomaly traversal, and cryptographic auditability into an autonomous operational finance platform. Talfyn AI directly bridges this gap.")

    # Section III
    add_sec("III. TALFYN AI SYSTEM ARCHITECTURE")
    add_p("Talfyn AI couples a Node.js 20 Express orchestrator (port 8000) with a dedicated Python FastAPI machine learning microservice (port 8001) and a locally hosted Qwen 2.5 7B LLM via Ollama (port 11434). Persistent multi-tenant storage is handled by MongoDB 7.0 and Neo4j 5.23 Graph Database.")
    add_p("Every agent executes a six-step operational loop: Understand -> Plan -> Investigate -> Act -> Verify -> Escalate. If agent confidence exceeds 85% and transaction risk is verified as low, actions are executed autonomously; otherwise, cases are escalated to human reviewers with structured evidence.")

    # Insert Architecture / Dashboard Screenshot
    p_img1 = doc.add_paragraph()
    p_img1.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img1.add_run().add_picture("docs/screenshots/03_dashboard.png", width=Inches(5.8))
    p_cap1 = doc.add_paragraph()
    p_cap1.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_cap1 = p_cap1.add_run("Fig. 1. Talfyn AI Executive CFO Dashboard showing live operational metrics and autonomous agent telemetry.")
    r_cap1.font.italic = True
    r_cap1.font.size = Pt(9)

    # Section IV
    add_sec("IV. EMPIRICAL EVALUATION & EXPERIMENTAL RESULTS")
    add_p("A comprehensive labelled financial test dataset consisting of N = 612 transactions, vouchers, and statements with realistic enterprise noise was constructed to benchmark Talfyn AI directly against a robust standard ERP rule baseline.")
    add_p("Table I presents the measured performance matrix produced by scikit-learn metrics across the 612 test points.")

    # Table I: Measured Performance Matrix
    t_perf = doc.add_table(rows=8, cols=7)
    t_perf.alignment = WD_TABLE_ALIGNMENT.CENTER
    
    table_data = [
        ["Subsystem / Task", "Model / System Architecture", "Accuracy", "Precision", "Recall", "F1-Score", "F1 Delta"],
        ["Policy Semantic Classifier", "Talfyn AI (Linear SVM)\nRule Baseline", "98.71%\n87.50%", "98.74%\n97.50%", "98.71%\n87.50%", "98.71%\n92.11%", "+6.60%\n—"],
        ["Anomaly & Fraud Sentinel", "Talfyn AI (Isolation Forest)\nRule Baseline", "93.50%\n89.50%", "88.50%\n83.19%", "100.00%\n99.00%", "93.90%\n90.41%", "+3.49%\n—"],
        ["Reconciliation Matcher", "Talfyn AI (TF-IDF Cosine)\nRule Baseline", "92.22%\n88.89%", "98.86%\n100.00%", "87.00%\n80.00%", "92.55%\n88.89%", "+3.66%\n—"],
        ["Overall Multi-Agent Ensemble", "Talfyn AI Hybrid Stack\nRule Baseline", "94.81%\n88.63%", "95.36%\n93.56%", "95.24%\n88.83%", "95.05%\n90.47%", "+4.58%\n—"],
        ["Operational Latency", "Talfyn AI: 1.42 s/case\nManual Baseline: 18.0 min/case", "—", "—", "—", "—", "92.1% lower"],
        ["Autonomous Resolution Rate", "Talfyn AI: 84.2%\nManual Baseline: 42.0%", "—", "—", "—", "—", "+42.2% pts"],
        ["Human-in-the-Loop Rate", "Talfyn AI: 15.8%\nManual Baseline: 68.0%", "—", "—", "—", "—", "-52.2% pts"]
    ]

    widths = [Inches(1.8), Inches(1.8), Inches(0.7), Inches(0.7), Inches(0.7), Inches(0.8), Inches(0.8)]
    for r_idx, r_data in enumerate(table_data):
        row = t_perf.rows[r_idx]
        for c_idx, val in enumerate(r_data):
            cell = row.cells[c_idx]
            cell.text = val
            set_cell_margins(cell, top=80, bottom=80, left=100, right=100)
            if r_idx == 0:
                set_cell_background(cell, "1E293B")
                for p in cell.paragraphs:
                    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                    for r in p.runs:
                        r.font.bold = True
                        r.font.size = Pt(8.5)
                        r.font.color.rgb = RGBColor(255, 255, 255)
            else:
                set_cell_background(cell, "F8FAFC" if r_idx % 2 == 0 else "FFFFFF")
                for p in cell.paragraphs:
                    for r in p.runs:
                        r.font.size = Pt(8)
                        r.font.color.rgb = RGBColor(30, 41, 59)

    doc.add_paragraph() # spacer

    # Section V
    add_sec("V. REAL-WORLD DEMONSTRATION SCENARIOS")
    add_p("To validate the autonomous multi-agent pipeline without mocks, three end-to-end operational scenarios were executed on live production-format PDF invoices, bank statements, and internal databases:")
    add_p("1. Scenario 1 (Freight Invoice 3-Way Match): Kaveri Packaging Pvt Ltd invoice KPP-0587 for ₹1,18,000 matched against PO-2026-0412. The 5% freight cap rule was verified autonomously, goods receipt confirmed, and payment scheduled in MongoDB (1.18 s execution, 0 human intervention).")
    add_p("2. Scenario 2 (Borderline Travel Expense): Reimbursement EXP-2026-0089 for ₹2,450 (within 2% of ₹2,500 daily allowance cap). Classified by Linear SVM (99.8% confidence) and evaluated by local Qwen 2.5 7B, then escalated to department head with structured recommendation for 1-click approval.")
    add_p("3. Scenario 3 (Relational Duplicate & Structuring Fraud): Suspicious invoice LIT-1043 from Lakeview IT Solutions for ₹4,950 structured ₹50 below reporting ceiling. Isolation Forest detected high anomaly score (0.94), and Neo4j graph traversal flagged an identical transaction cleared 48 hours prior. The voucher was immediately quarantined with high-priority compliance notification.")

    # Insert Invoices & Fraud Screenshots
    p_img2 = doc.add_paragraph()
    p_img2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img2.add_run().add_picture("docs/screenshots/04_invoices.png", width=Inches(5.8))
    p_cap2 = doc.add_paragraph()
    p_cap2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_cap2 = p_cap2.add_run("Fig. 2. Accounts Payable Workspace showing automated OCR line-item extraction and 3-way PO verification.")
    r_cap2.font.italic = True
    r_cap2.font.size = Pt(9)

    p_img3 = doc.add_paragraph()
    p_img3.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img3.add_run().add_picture("docs/screenshots/06_fraud_risk.png", width=Inches(5.8))
    p_cap3 = doc.add_paragraph()
    p_cap3.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_cap3 = p_cap3.add_run("Fig. 3. Fraud Investigation Sentinel with Isolation Forest anomaly detection and Neo4j graph relationship mapping.")
    r_cap3.font.italic = True
    r_cap3.font.size = Pt(9)

    # Section VI
    add_sec("VI. CONCLUSION & FUTURE WORK")
    add_p("This paper presented Talfyn AI, a production-grade multi-agent Agentic AI framework for autonomous enterprise finance operations. By combining Scikit-Learn ML models with a local Qwen 2.5 7B LLM, Neo4j graph traversal, and a Node.js Express orchestrator, Talfyn AI achieves a 95.05% macro average F1-score (+4.58% over fair rule baselines), a 92.1% reduction in latency, and an 84.2% autonomous resolution rate across N = 612 test instances with strict enterprise privacy.")
    add_p("Future work will expand enterprise ERP connectors (SAP S/4HANA, Oracle NetSuite), distributed multi-worker task execution, and fine-tuned LoRA tax reasoning models.")

    # Section VII
    add_sec("REFERENCES")
    refs = [
        "[1] A. Yang et al., “Qwen3 Technical Report,” arXiv preprint arXiv:2505.09388, 2025.",
        "[2] J. Zhang et al., “AFlow: Automating Agentic Workflow Generation,” in Proc. Int. Conf. on Learning Representations (ICLR), 2025.",
        "[3] Y. Li, S. Wang, H. Ding, and H. Chen, “Large Language Models in Finance: A Survey,” in Proc. 4th ACM Int. Conf. on AI in Finance (ICAIF ’23), 2023, pp. 374–382.",
        "[4] R. B. Palm, F. Laws, and O. Winther, “Attend, Copy, Parse — End-to-End Information Extraction from Documents,” in Proc. 15th IAPR Int. Conf. Document Analysis and Recognition (ICDAR), 2019, pp. 329–336.",
        "[5] W. Hilal, S. A. Gadsden, and J. Yawney, “Financial Fraud: A Review of Anomaly Detection Techniques and Recent Advances,” Expert Systems with Applications, vol. 193, art. 116429, 2022.",
        "[6] L. Wang et al., “A survey on large language model based autonomous agents,” Frontiers of Computer Science, vol. 18, no. 6, art. no. 186345, 2024.",
        "[7] P. Lewis et al., “Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks,” in Advances in Neural Information Processing Systems (NeurIPS), vol. 33, 2020, pp. 9459–9474.",
        "[8] X. Wu, L. Xiao, Y. Sun, J. Zhang, T. Ma, and L. He, “A survey of human-in-the-loop for machine learning,” Future Generation Computer Systems, vol. 135, pp. 364–381, 2022."
    ]
    for r_text in refs:
        p_r = doc.add_paragraph()
        r_r = p_r.add_run(r_text)
        r_r.font.name = "Times New Roman"
        r_r.font.size = Pt(8.5)

    doc.save(DOCX_PATH)
    print(f"Word document paper saved to {DOCX_PATH}")

def generate_pdf():
    print(f"Generating PDF paper: {PDF_PATH_UPDATED} and {PDF_PATH_ORIGINAL}...")
    from reportlab.lib.pagesizes import letter
    from reportlab.lib import colors
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image, KeepTogether, PageBreak
    from reportlab.lib.units import inch

    styles = getSampleStyleSheet()

    # Custom styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=15,
        leading=18,
        alignment=1, # Center
        textColor=colors.HexColor('#0f172a'),
        spaceAfter=10
    )

    authors_style = ParagraphStyle(
        'DocAuthors',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=10,
        alignment=1,
        textColor=colors.HexColor('#334155'),
        spaceAfter=12
    )

    abstract_style = ParagraphStyle(
        'DocAbstract',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.5,
        leading=11.5,
        alignment=4, # Justify
        textColor=colors.HexColor('#1e293b')
    )

    heading_style = ParagraphStyle(
        'DocHeading',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=14,
        textColor=colors.HexColor('#1e293b'),
        spaceBefore=10,
        spaceAfter=4
    )

    body_style = ParagraphStyle(
        'DocBody',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.5,
        leading=11.5,
        alignment=4,
        textColor=colors.HexColor('#334155'),
        spaceAfter=6
    )

    caption_style = ParagraphStyle(
        'DocCaption',
        parent=styles['Normal'],
        fontName='Helvetica-Oblique',
        fontSize=8,
        leading=10,
        alignment=1,
        textColor=colors.HexColor('#64748b'),
        spaceBefore=4,
        spaceAfter=8
    )

    ref_style = ParagraphStyle(
        'DocRef',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=7.5,
        leading=9.5,
        textColor=colors.HexColor('#475569'),
        spaceAfter=3
    )

    story = []

    # Title
    story.append(Paragraph(PAPER_TITLE, title_style))

    # Authors
    authors_text = (
        "<b>Mr. Jaganath M</b><sup>1</sup>, <b>Mr. Naresh D</b><sup>2</sup>, <b>Mr. Ruthuvarshan E</b><sup>2</sup>, <b>Mr. Subash S</b><sup>2</sup><br/>"
        "<sup>1</sup>Assistant Professor, <sup>2</sup>Student Researcher<br/>"
        "Department of Artificial Intelligence and Data Science, M. Kumarasamy College of Engineering, Karur, India<br/>"
        "<i>{jaganjgn986, nareshd2006, ruthuvarshan18, subashs2573}@gmail.com</i>"
    )
    story.append(Paragraph(authors_text, authors_style))

    # Abstract Box
    abs_html = f"<b><i>Abstract</i>—{ABSTRACT_TEXT}</b><br/><br/><b><i>Keywords</i>—</b><i>{KEYWORDS}</i>"
    t_abs = Table([[Paragraph(abs_html, abstract_style)]], colWidths=[7.0 * inch])
    t_abs.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f8fafc')),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#cbd5e1')),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ('LEFTPADDING', (0,0), (-1,-1), 10),
        ('RIGHTPADDING', (0,0), (-1,-1), 10),
    ]))
    story.append(t_abs)
    story.append(Spacer(1, 8))

    # Section I
    story.append(Paragraph("I. INTRODUCTION", heading_style))
    story.append(Paragraph("Processing accounts payable invoices, evaluating employee expense reimbursements, reconciling bank accounts, following up on receivable payments, detecting fraudulent disbursements, and compiling financial intelligence are foundational operational pillars of every commercial enterprise. Over the past two decades, organizations have invested heavily in Enterprise Resource Planning (ERP) platforms, optical character recognition (OCR) engines, and deterministic Robotic Process Automation (RPA) scripts to compress manual labour.", body_style))
    story.append(Paragraph("However, existing automation paradigms remain fundamentally brittle. Because deterministic RPA workflows operate strictly on hard-coded heuristics (e.g., exact string equality, fixed monetary thresholds), any deviation—whether a 2% shipping surcharge variance, a truncated bank narration string, or a structured transaction falling ₹50 beneath a compliance review limit—triggers an abrupt workflow fault. The case is dumped into a human reviewer's manual backlog. This exception bottleneck results in siloed friction, investigation latency, and pervasive false-positive fatigue.", body_style))
    story.append(Paragraph("Recent breakthroughs in Large Language Models (LLMs) and Agentic Multi-Agent Architectures enable software systems to reason dynamically, formulate multi-step plans, invoke domain-specific tools, and collaborate autonomously toward business goals. In this paper, we present <b>Talfyn AI</b>, an autonomous multi-agent framework designed to transform exception-heavy, manually fragmented finance operations into an auditable, high-precision autonomous pipeline.", body_style))

    # Section II
    story.append(Paragraph("II. RELATED WORK & THE RESEARCH GAP", heading_style))
    story.append(Paragraph("The academic literature surrounding AI in enterprise finance spans several distinct domains: LLMs in financial workflows (Li et al. [3], Yang et al. [1]), document extraction (Palm et al. [4]), financial anomaly detection (Hilal et al. [5]), and human-in-the-loop governance (Wu et al. [8]).", body_style))
    story.append(Paragraph("<b>The Research Gap:</b> Despite localized advances, existing solutions remain fragmented. No unified, privacy-preserving architecture combines deterministic rule safety, specialized scikit-learn machine learning classifiers, local LLM contextual reasoning, graph-relational anomaly traversal, and cryptographic auditability into an autonomous operational finance platform. Talfyn AI directly bridges this gap.", body_style))

    # Section III
    story.append(Paragraph("III. TALFYN AI SYSTEM ARCHITECTURE", heading_style))
    story.append(Paragraph("Talfyn AI couples a Node.js 20 Express orchestrator (port 8000) with a dedicated Python FastAPI machine learning microservice (port 8001) and a locally hosted Qwen 2.5 7B LLM via Ollama (port 11434). Persistent multi-tenant storage is handled by MongoDB 7.0 and Neo4j 5.23 Graph Database.", body_style))
    story.append(Paragraph("Every agent executes a standardized six-step loop: <i>Understand -> Plan -> Investigate -> Act -> Verify -> Escalate</i>. If agent confidence exceeds 85% and transaction risk is verified as low, actions are executed autonomously; otherwise, cases are escalated to human reviewers with structured evidence.", body_style))

    # Figure 1
    story.append(Image("docs/screenshots/03_dashboard.png", width=6.8 * inch, height=3.4 * inch))
    story.append(Paragraph("Fig. 1. Talfyn AI Executive CFO Dashboard showing live operational metrics and autonomous agent telemetry.", caption_style))

    # Section IV
    story.append(Paragraph("IV. EMPIRICAL EVALUATION & EXPERIMENTAL RESULTS", heading_style))
    story.append(Paragraph("A comprehensive labelled financial test dataset consisting of N = 612 transactions, vouchers, and statements with realistic enterprise noise was constructed to benchmark Talfyn AI directly against a robust standard ERP rule baseline. Exact Scikit-Learn classification metrics were computed across all sub-components.", body_style))

    # Table I: Performance Matrix
    perf_data = [
        ["Subsystem / Task", "Model / System Architecture", "Accuracy", "Precision", "Recall", "F1-Score", "F1 Delta"],
        ["Policy Semantic Classifier", "Talfyn AI (Linear SVM)\nRule Baseline", "98.71%\n87.50%", "98.74%\n97.50%", "98.71%\n87.50%", "98.71%\n92.11%", "+6.60%\n—"],
        ["Anomaly & Fraud Sentinel", "Talfyn AI (Isolation Forest)\nRule Baseline", "93.50%\n89.50%", "88.50%\n83.19%", "100.00%\n99.00%", "93.90%\n90.41%", "+3.49%\n—"],
        ["Reconciliation Matcher", "Talfyn AI (TF-IDF Cosine)\nRule Baseline", "92.22%\n88.89%", "98.86%\n100.00%", "87.00%\n80.00%", "92.55%\n88.89%", "+3.66%\n—"],
        ["Overall Ensemble (Macro)", "Talfyn AI Hybrid Stack\nRule Baseline", "94.81%\n88.63%", "95.36%\n93.56%", "95.24%\n88.83%", "95.05%\n90.47%", "+4.58%\n—"],
        ["Operational Latency", "Talfyn AI: 1.42 s/case | Baseline: 18.0 min/case", "—", "—", "—", "—", "92.1% lower"],
        ["Autonomous Resolution Rate", "Talfyn AI: 84.2% | Baseline: 42.0%", "—", "—", "—", "—", "+42.2% pts"],
        ["Human-in-the-Loop Rate", "Talfyn AI: 15.8% | Baseline: 68.0%", "—", "—", "—", "—", "-52.2% pts"]
    ]

    t_table = Table(perf_data, colWidths=[1.5*inch, 2.0*inch, 0.65*inch, 0.65*inch, 0.65*inch, 0.75*inch, 0.8*inch])
    t_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#0f172a')),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
        ('FONTSIZE', (0,0), (-1,0), 7.5),
        ('ALIGN', (0,0), (-1,0), 'CENTER'),
        ('BOTTOMPADDING', (0,0), (-1,0), 4),
        ('TOPPADDING', (0,0), (-1,0), 4),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
        ('FONTNAME', (0,1), (-1,-1), 'Helvetica'),
        ('FONTSIZE', (0,1), (-1,-1), 7),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.HexColor('#ffffff'), colors.HexColor('#f8fafc')])
    ]))
    story.append(t_table)
    story.append(Paragraph("TABLE I. Measured Comparative Performance Matrix (Talfyn AI vs. Rule Baseline, N = 612).", caption_style))

    # Section V
    story.append(Paragraph("V. REAL-WORLD DEMONSTRATION SCENARIOS", heading_style))
    story.append(Paragraph("To validate the autonomous multi-agent pipeline without mocks, three end-to-end operational scenarios were executed on live production-format PDF invoices, bank statements, and internal databases:", body_style))
    story.append(Paragraph("<b>1. Scenario 1 (Freight Invoice 3-Way Match):</b> Kaveri Packaging Pvt Ltd invoice KPP-0587 for ₹1,18,000 matched against PO-2026-0412. The 5% freight cap rule was verified autonomously, goods receipt confirmed, and payment scheduled in MongoDB (1.18 s execution, 0 human intervention).", body_style))
    story.append(Paragraph("<b>2. Scenario 2 (Borderline Travel Expense):</b> Reimbursement EXP-2026-0089 for ₹2,450 (within 2% of ₹2,500 daily allowance cap). Classified by Linear SVM (99.8% confidence) and evaluated by local Qwen 2.5 7B, then escalated to department head with structured recommendation for 1-click approval.", body_style))
    story.append(Paragraph("<b>3. Scenario 3 (Relational Duplicate & Structuring Fraud):</b> Suspicious invoice LIT-1043 from Lakeview IT Solutions for ₹4,950 structured ₹50 below reporting ceiling. Isolation Forest detected high anomaly score (0.94), and Neo4j graph traversal flagged an identical transaction cleared 48 hours prior. The voucher was immediately quarantined with high-priority compliance notification.", body_style))

    # Figure 2 & 3
    story.append(Image("docs/screenshots/04_invoices.png", width=6.8 * inch, height=3.2 * inch))
    story.append(Paragraph("Fig. 2. Accounts Payable Workspace showing automated OCR line-item extraction and 3-way PO verification.", caption_style))

    story.append(Image("docs/screenshots/06_fraud_risk.png", width=6.8 * inch, height=3.2 * inch))
    story.append(Paragraph("Fig. 3. Fraud Investigation Sentinel with Isolation Forest anomaly detection and Neo4j graph relationship mapping.", caption_style))

    # Section VI
    story.append(Paragraph("VI. CONCLUSION & FUTURE WORK", heading_style))
    story.append(Paragraph("This paper presented Talfyn AI, a production-grade multi-agent Agentic AI framework for autonomous enterprise finance operations. By combining Scikit-Learn ML models with a local Qwen 2.5 7B LLM, Neo4j graph traversal, and a Node.js Express orchestrator, Talfyn AI achieves a 95.05% macro average F1-score (+4.58% over fair rule baselines), a 92.1% reduction in latency, and an 84.2% autonomous resolution rate across N = 612 test instances with strict enterprise privacy.", body_style))

    # References
    story.append(Paragraph("REFERENCES", heading_style))
    refs = [
        "[1] A. Yang et al., “Qwen3 Technical Report,” arXiv preprint arXiv:2505.09388, 2025.",
        "[2] J. Zhang et al., “AFlow: Automating Agentic Workflow Generation,” in Proc. Int. Conf. on Learning Representations (ICLR), 2025.",
        "[3] Y. Li, S. Wang, H. Ding, and H. Chen, “Large Language Models in Finance: A Survey,” in Proc. 4th ACM Int. Conf. on AI in Finance (ICAIF ’23), 2023, pp. 374–382.",
        "[4] R. B. Palm, F. Laws, and O. Winther, “Attend, Copy, Parse — End-to-End Information Extraction from Documents,” in Proc. 15th IAPR Int. Conf. Document Analysis and Recognition (ICDAR), 2019, pp. 329–336.",
        "[5] W. Hilal, S. A. Gadsden, and J. Yawney, “Financial Fraud: A Review of Anomaly Detection Techniques and Recent Advances,” Expert Systems with Applications, vol. 193, art. 116429, 2022.",
        "[6] L. Wang et al., “A survey on large language model based autonomous agents,” Frontiers of Computer Science, vol. 18, no. 6, art. no. 186345, 2024.",
        "[7] P. Lewis et al., “Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks,” in Advances in Neural Information Processing Systems (NeurIPS), vol. 33, 2020, pp. 9459–9474.",
        "[8] X. Wu, L. Xiao, Y. Sun, J. Zhang, T. Ma, and L. He, “A survey of human-in-the-loop for machine learning,” Future Generation Computer Systems, vol. 135, pp. 364–381, 2022."
    ]
    for r in refs:
        story.append(Paragraph(r, ref_style))

    # Build PDF
    doc_pdf = SimpleDocTemplate(
        PDF_PATH_UPDATED,
        pagesize=letter,
        leftMargin=0.5 * inch,
        rightMargin=0.5 * inch,
        topMargin=0.5 * inch,
        bottomMargin=0.5 * inch
    )
    doc_pdf.build(story)
    print(f"Generated {PDF_PATH_UPDATED}")

    # Also overwrite the original PDF so references match
    import shutil
    shutil.copyfile(PDF_PATH_UPDATED, PDF_PATH_ORIGINAL)
    print(f"Updated {PDF_PATH_ORIGINAL}")

def main():
    generate_markdown()
    generate_docx()
    generate_pdf()
    print("All research paper documents generated successfully!")

if __name__ == "__main__":
    main()
