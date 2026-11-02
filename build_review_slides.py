import os
import sys
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

# Styling constants
COLOR_BG_DARK   = RGBColor(15, 23, 42)     # #0f172a
COLOR_BG_LIGHT  = RGBColor(248, 250, 252) # #f8fafc
COLOR_CARD      = RGBColor(255, 255, 255)
COLOR_PRIMARY   = RGBColor(37, 99, 235)    # #2563eb
COLOR_ACCENT    = RGBColor(16, 185, 129)   # #10b981
COLOR_TEXT_MAIN = RGBColor(15, 23, 42)
COLOR_TEXT_MUTED= RGBColor(100, 116, 139)
COLOR_WHITE     = RGBColor(255, 255, 255)
COLOR_BORDER    = RGBColor(226, 232, 240)

def set_slide_bg(slide, color):
    background = slide.background
    fill = background.fill
    fill.solid()
    fill.fore_color.rgb = color

def add_header(slide, title_text, category_text="TALFYN AI — PROJECT REVIEW"):
    # Header banner
    tb = slide.shapes.add_textbox(Inches(0.8), Inches(0.4), Inches(11.7), Inches(0.9))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_top = tf.margin_right = tf.margin_bottom = 0
    
    p0 = tf.paragraphs[0]
    p0.text = category_text.upper()
    p0.font.size = Pt(10)
    p0.font.bold = True
    p0.font.color.rgb = COLOR_PRIMARY
    
    p1 = tf.add_paragraph()
    p1.text = title_text
    p1.font.size = Pt(22)
    p1.font.bold = True
    p1.font.color.rgb = COLOR_TEXT_MAIN

def add_bullet_card(slide, left, top, width, height, title, bullets, bg_color=COLOR_CARD, border_color=COLOR_BORDER):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(left), Inches(top), Inches(width), Inches(height))
    shape.fill.solid()
    shape.fill.fore_color.rgb = bg_color
    shape.line.color.rgb = border_color
    shape.line.width = Pt(1.5)
    
    tf = shape.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(0.3)
    tf.margin_right = Inches(0.3)
    tf.margin_top = Inches(0.25)
    tf.margin_bottom = Inches(0.25)
    
    p0 = tf.paragraphs[0]
    p0.text = title
    p0.font.size = Pt(15)
    p0.font.bold = True
    p0.font.color.rgb = COLOR_PRIMARY
    p0.space_after = Pt(10)
    
    for b in bullets:
        p = tf.add_paragraph()
        p.text = "• " + b
        p.font.size = Pt(12)
        p.font.color.rgb = COLOR_TEXT_MAIN
        p.space_after = Pt(6)

def build_presentation(output_path):
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank_layout = prs.slide_layouts[6] # completely blank layout

    # ══════════════════════════════════════════════════════════════════════════
    # SLIDE 1: TITLE SLIDE (Dark Premium Theme)
    # ══════════════════════════════════════════════════════════════════════════
    s1 = prs.slides.add_slide(blank_layout)
    set_slide_bg(s1, COLOR_BG_DARK)
    
    tb = s1.shapes.add_textbox(Inches(1.2), Inches(1.5), Inches(11.0), Inches(4.5))
    tf = tb.text_frame
    tf.word_wrap = True
    
    p = tf.paragraphs[0]
    p.text = "TALFYN AI"
    p.font.size = Pt(44)
    p.font.bold = True
    p.font.color.rgb = RGBColor(96, 165, 250) # Light blue accent
    
    p2 = tf.add_paragraph()
    p2.text = "Autonomous Multi-Agent AI Framework for Financial Operations & Compliance"
    p2.font.size = Pt(26)
    p2.font.bold = True
    p2.font.color.rgb = COLOR_WHITE
    p2.space_before = Pt(8)
    p2.space_after = Pt(20)
    
    p3 = tf.add_paragraph()
    p3.text = "Hybrid Machine Learning • Local Qwen 2.5 LLM • Neo4j Relational Graphs • Human-in-the-Loop Orchestration"
    p3.font.size = Pt(14)
    p3.font.color.rgb = RGBColor(148, 163, 184)
    p3.space_after = Pt(36)
    
    p4 = tf.add_paragraph()
    p4.text = "Presented by: NARESH D (927623BAD067)  •  RUTHUVARSHAN E (927623BAD093)  •  SUBASH S (927623BAD109)"
    p4.font.size = Pt(13)
    p4.font.bold = True
    p4.font.color.rgb = COLOR_WHITE
    
    p5 = tf.add_paragraph()
    p5.text = "Supervisor: Mr. JAGANATH M, Assistant Professor, Department of Artificial Intelligence and Data Science"
    p5.font.size = Pt(12)
    p5.font.color.rgb = RGBColor(203, 213, 225)
    
    p6 = tf.add_paragraph()
    p6.text = "M. Kumarasamy College of Engineering, Karur — November 2026"
    p6.font.size = Pt(11)
    p6.font.color.rgb = RGBColor(148, 163, 184)

    # ══════════════════════════════════════════════════════════════════════════
    # SLIDE 2: THE PROBLEM STATEMENT & INDUSTRIAL CONTEXT
    # ══════════════════════════════════════════════════════════════════════════
    s2 = prs.slides.add_slide(blank_layout)
    set_slide_bg(s2, COLOR_BG_LIGHT)
    add_header(s2, "Industrial Problem Statement: The Limits of Deterministic Finance")
    
    add_bullet_card(s2, 0.8, 1.5, 3.6, 5.3, "1. Manual Workflow Bottlenecks", [
        "Corporate accounts payable & receivable workflows consume 18+ minutes per invoice.",
        "Manual invoice extraction, ledger transcription, and bank reconciliation cause massive delays.",
        "Human accountants face invoice backlog during financial month-end reconciliations."
    ])
    add_bullet_card(s2, 4.8, 1.5, 3.6, 5.3, "2. Failure of Legacy Rule Engines", [
        "Traditional ERP rules rely on brittle regex matching (e.g. rigid keywords 'hotel' or 'meal').",
        "Semantic phrasing like 'conveyance' or 'team nourishment' bypasses conventional rules.",
        "Fixed threshold rules (> ₹10,000) false-flag legitimate SaaS bills while missing structuring fraud."
    ])
    add_bullet_card(s2, 8.8, 1.5, 3.6, 5.3, "3. Data Privacy & Cross-Silo Blindspots", [
        "Public LLM cloud APIs (OpenAI/Anthropic) violate corporate privacy and financial GDPR / RBI mandates.",
        "Relational disconnect between bank feeds and internal invoices allows duplicate payment smurfing.",
        "Absence of verifiable audit trails makes automated decisions unaccountable to CFOs."
    ])

    # ══════════════════════════════════════════════════════════════════════════
    # SLIDE 3: TALFYN AI PARADIGM & OBJECTIVES
    # ══════════════════════════════════════════════════════════════════════════
    s3 = prs.slides.add_slide(blank_layout)
    set_slide_bg(s3, COLOR_BG_LIGHT)
    add_header(s3, "Talfyn AI: The Autonomous Agentic Paradigm")
    
    add_bullet_card(s3, 0.8, 1.5, 5.6, 5.3, "Core Technical Objectives", [
        "Autonomous Task Orchestration: Replace manual human queues with 6 specialized domain agents acting across accounts payable, receivables, and compliance.",
        "Privacy-First Hybrid Intelligence: Pair high-throughput Scikit-Learn ML models with a local Qwen 2.5 7B LLM running on-premises via Ollama (zero data egress).",
        "Deterministic-First Decision Gates: Low-uncertainty items resolve instantaneously; ambiguous or high-materiality items cleanly escalate to human managers.",
        "Multi-Tenant Isolation & Immutable Auditability: Strict tenant cryptographic boundaries with complete audit ledger logging for every model deliberation."
    ])
    add_bullet_card(s3, 6.8, 1.5, 5.6, 5.3, "Key Architectural Innovations", [
        "Event-Driven Task Graph: BullMQ/Redis asynchronous job distribution coordinating agent pipelines.",
        "Polyglot Relational Persistence: Neo4j knowledge graph mapping cross-collection connections (Invoices, Payments, Bank Feeds) across 2-hop traversals.",
        "FastAPI Inference Microservice: Dedicated Python sub-millisecond ML engine exposing SVM categorization and Isolation Forest anomaly endpoints.",
        "Real-Time SSE Telemetry: Live Server-Sent Events updating CFO dashboards as multi-agent tasks execute."
    ])

    # ══════════════════════════════════════════════════════════════════════════
    # SLIDE 4: FULL-STACK ARCHITECTURAL BLUEPRINT
    # ══════════════════════════════════════════════════════════════════════════
    s4 = prs.slides.add_slide(blank_layout)
    set_slide_bg(s4, COLOR_BG_LIGHT)
    add_header(s4, "Real System Architecture: Hybrid Multi-Tier Stack")
    
    add_bullet_card(s4, 0.8, 1.5, 3.6, 2.5, "Frontend Tier", [
        "React 18 & Vite SPA",
        "Role-Based CFO & Super Admin Dashboards",
        "Real-Time SSE Agent Telemetry Stream"
    ])
    add_bullet_card(s4, 4.8, 1.5, 3.6, 2.5, "Orchestration & Gateway", [
        "Node.js 20 & Express Core Gateway",
        "Asynchronous BullMQ Task Queues & Redis",
        "Strict JWT & Multi-Tenant Middleware"
    ])
    add_bullet_card(s4, 8.8, 1.5, 3.6, 2.5, "Hybrid Intelligence Tier", [
        "FastAPI Python ML Engine (Port 8001)",
        "Scikit-Learn SVM & Isolation Forest",
        "Local Qwen 2.5 7B LLM via Ollama"
    ])
    add_bullet_card(s4, 0.8, 4.3, 5.6, 2.6, "Data & Knowledge Persistence", [
        "MongoDB 7.0: Multi-tenant isolated documents, transactions, and audit logs.",
        "Neo4j 5.23: Graph relationships (SAME_VENDOR, REFERENCES, BANK_MATCHES).",
        "Redis 7.2: Fast caching, rate-limiting, and distributed queue locking."
    ])
    add_bullet_card(s4, 6.8, 4.3, 5.6, 2.6, "Compliance & External Ingestion", [
        "Mailpit SMTP / Email Intake: Autonomous background ingestion of vendor PDF invoices.",
        "Standard Statement Parser: Multi-format CSV/JSON/TXT bank feed ingestion.",
        "Audit Log Engine: Tamper-evident trace of all agent decisions and human actions."
    ])

    # ══════════════════════════════════════════════════════════════════════════
    # SLIDE 5: THE 6 AUTONOMOUS AGENTS IN DETAIL
    # ══════════════════════════════════════════════════════════════════════════
    s5 = prs.slides.add_slide(blank_layout)
    set_slide_bg(s5, COLOR_BG_LIGHT)
    add_header(s5, "Domain Agent Fleet: Specialized Autonomous Capabilities")
    
    add_bullet_card(s5, 0.8, 1.5, 3.6, 2.5, "1. Invoice Processing Agent", [
        "OCR metadata extraction & normalisation.",
        "Autonomous 3-Way Match with purchase orders.",
        "Automated line-item tax and total verification."
    ])
    add_bullet_card(s5, 4.8, 1.5, 3.6, 2.5, "2. Expense Management Agent", [
        "Semantic category classification via Linear SVM.",
        "Policy cap reasoning with local Qwen 2.5 LLM.",
        "Borderline uncertainty escalation to managers."
    ])
    add_bullet_card(s5, 8.8, 1.5, 3.6, 2.5, "3. Bank Reconciliation Agent", [
        "Bi-gram TF-IDF Cosine transaction matching.",
        "Neo4j split payment & deposit discovery.",
        "Contradiction detection on duplicate settlements."
    ])
    add_bullet_card(s5, 0.8, 4.3, 3.6, 2.5, "4. Payment Follow-up Agent", [
        "Automated overdue aging analysis.",
        "Dynamic dunning tone (Polite -> Firm -> Urgent).",
        "Dispute detection and human escalation."
    ])
    add_bullet_card(s5, 4.8, 4.3, 3.6, 2.5, "5. Fraud Investigation Agent", [
        "Isolation Forest statistical outlier scoring.",
        "Typosquatted vendor detection (e.g. Micr0s0ft).",
        "Structuring detection (₹4,950 under ₹5k cap)."
    ])
    add_bullet_card(s5, 8.8, 4.3, 3.6, 2.5, "6. Financial Reporting Agent", [
        "Cross-collection ledger consistency auditing.",
        "Autonomous Qwen LLM executive narrative.",
        "Data-integrity quarantine for human finance audit."
    ])

    # ══════════════════════════════════════════════════════════════════════════
    # SLIDE 6: MEASURED ML BENCHMARK RESULTS (THE RESULTS TABLE)
    # ══════════════════════════════════════════════════════════════════════════
    s6 = prs.slides.add_slide(blank_layout)
    set_slide_bg(s6, COLOR_BG_LIGHT)
    add_header(s6, "Empirical Evaluation: Measured Results vs. Rule-Only Baselines")
    
    # Table Shape
    rows, cols = 5, 6
    left, top, width, height = Inches(0.8), Inches(1.5), Inches(11.7), Inches(3.2)
    table_shape = s6.shapes.add_table(rows, cols, left, top, width, height)
    table = table_shape.table
    
    headers = ["Component / Task", "Architecture", "Accuracy", "Precision", "Recall", "F1-Score"]
    for i, h in enumerate(headers):
        cell = table.cell(0, i)
        cell.text = h
        cell.fill.solid()
        cell.fill.fore_color.rgb = COLOR_PRIMARY
        for p in cell.text_frame.paragraphs:
            p.font.size = Pt(13)
            p.font.bold = True
            p.font.color.rgb = COLOR_WHITE
            p.alignment = PP_ALIGN.CENTER
            
    data = [
        ["Policy Classifier (4-Class)", "Talfyn AI (Linear SVM)\nStandard Keyword Rules", "98.71%\n87.50%", "98.74%\n97.50%", "98.71%\n87.50%", "98.71% (+6.60%)\n92.11%"],
        ["Anomaly & Fraud Detector", "Talfyn AI (Isolation Forest)\nStandard Heuristic Rules", "93.50%\n89.50%", "88.50%\n83.19%", "100.00%\n99.00%", "93.90% (+3.49%)\n90.41%"],
        ["Reconciliation Matcher", "Talfyn AI (TF-IDF Cosine)\nStandard Heuristic Rules", "92.22%\n88.89%", "98.86%\n100.00%", "87.00%\n80.00%", "92.55% (+3.66%)\n88.89%"],
        ["Talfyn AI Overall Ensemble", "Talfyn Multi-Agent Stack\nStandard Rule-Only System", "94.81%\n88.63%", "95.36%\n93.56%", "95.24%\n88.83%", "95.05% (+4.58%)\n90.47%"]
    ]
    
    for row_idx, row_data in enumerate(data):
        for col_idx, val in enumerate(row_data):
            cell = table.cell(row_idx + 1, col_idx)
            cell.text = val
            cell.fill.solid()
            cell.fill.fore_color.rgb = COLOR_CARD if row_idx % 2 == 0 else RGBColor(241, 245, 249)
            for p in cell.text_frame.paragraphs:
                p.font.size = Pt(11)
                p.font.color.rgb = COLOR_TEXT_MAIN
                if col_idx in [2, 3, 4, 5]:
                    p.alignment = PP_ALIGN.CENTER

    add_bullet_card(s6, 0.8, 5.0, 11.7, 1.8, "Key Empirical Discoveries (N = 612 Labelled Test Instances with Enterprise Noise)", [
        "Policy Classifier SVM (98.71% F1): Generalizes over compound/ambiguous descriptions (e.g. food on travel, emergency taxi stationery) where keyword rules misclassified.",
        "Isolation Forest (93.90% F1): Effectively captures subtle structuring (₹4,950 under ₹5k cap) and high-variance spikes with 100% anomaly recall.",
        "TF-IDF Reconciliation (92.55% F1): Subword n-grams overcome messy abbreviations, bank codes, and truncation where standard rules fail on unmatched codes."
    ])

    # ══════════════════════════════════════════════════════════════════════════
    # SLIDE 7: LIVE DEMO SCENARIOS (E2E OPERATIONAL VALIDATION)
    # ══════════════════════════════════════════════════════════════════════════
    s7 = prs.slides.add_slide(blank_layout)
    set_slide_bg(s7, COLOR_BG_LIGHT)
    add_header(s7, "Live End-to-End Operational Scenarios (No Mocks)")
    
    add_bullet_card(s7, 0.8, 1.5, 3.6, 5.3, "Scenario 1: Freight 3-Way Match", [
        "Input: Kaveri Packaging Pvt Ltd invoice for ₹1,18,000 (PDF upload).",
        "Autonomous Match: Matched against PO-2026-0412.",
        "Policy Cap Validation: Verified freight charge cap of 5% (₹5,000 max allowed).",
        "Autonomous Action: Fully approved; scheduled payment record created for net-30 terms.",
        "Audit Trail: 15 audit events logged with cryptographic precision."
    ])
    add_bullet_card(s7, 4.8, 1.5, 3.6, 5.3, "Scenario 2: Borderline Expense", [
        "Input: ₹2,450 local travel expense claim submitted with taxi receipt.",
        "Policy Reasoning: Company policy sets ₹2,500 maximum allowance.",
        "Ambiguity Detection: Expense is within 2% of maximum limit.",
        "Autonomous Action: Escalated to Finance Manager for sign-off with natural language explanation.",
        "Human Decision: Approved by manager; status transitioned to approved."
    ])
    add_bullet_card(s7, 8.8, 1.5, 3.6, 5.3, "Scenario 3: Duplicate Fraud & Structuring", [
        "Input: Ingested ₹4,950 invoice for 'Micr0s0ft' with duplicate bank transaction reference.",
        "Anomaly Detection: Isolation Forest scores 85/100 risk (structuring right below ₹5k cap + typosquatting).",
        "Graph Traversal: Neo4j detects transaction reference already settled.",
        "Autonomous Action: Frozen disbursement; escalated to Compliance with zero auto-resolution.",
        "Audit Trail: Quarantined with full evidence chain preserved."
    ])

    # ══════════════════════════════════════════════════════════════════════════
    # SLIDE 8: SYSTEM SCREENSHOTS — EXECUTIVE CFO DASHBOARD
    # ══════════════════════════════════════════════════════════════════════════
    s8 = prs.slides.add_slide(blank_layout)
    set_slide_bg(s8, COLOR_BG_LIGHT)
    add_header(s8, "System Walkthrough: Executive Operational Dashboard")
    
    img_path = "docs/screenshots/03_dashboard.png"
    if os.path.exists(img_path):
        s8.shapes.add_picture(img_path, Inches(0.8), Inches(1.5), width=Inches(7.8))
        
    add_bullet_card(s8, 8.9, 1.5, 3.6, 5.3, "Dashboard Highlights", [
        "Real-Time Telemetry: Live KPI cards for pending approvals, processed invoices, and active risk alerts.",
        "AI Fleet Status: Real-time agent monitoring indicators displaying active background tasks.",
        "Zero-Bottleneck State: Dynamic guidance panels directing finance managers to prioritized tasks.",
        "Recent Financial Stream: Real-time ledger updates with instant risk badges and one-click review actions."
    ])

    # ══════════════════════════════════════════════════════════════════════════
    # SLIDE 9: SYSTEM SCREENSHOTS — INVOICE AP WORKSPACE & 3-WAY MATCH
    # ══════════════════════════════════════════════════════════════════════════
    s9 = prs.slides.add_slide(blank_layout)
    set_slide_bg(s9, COLOR_BG_LIGHT)
    add_header(s9, "System Walkthrough: Invoice Ingestion & 3-Way PO Matching")
    
    img_path = "docs/screenshots/04_invoices.png"
    if os.path.exists(img_path):
        s9.shapes.add_picture(img_path, Inches(0.8), Inches(1.5), width=Inches(7.8))
        
    add_bullet_card(s9, 8.9, 1.5, 3.6, 5.3, "Invoice Workspace", [
        "Inbound Ingestion: Direct drag-and-drop PDF ingestion + automated Mailpit SMTP email poller.",
        "Confidence Badging: Real-time visual risk badges (Low, Medium, High).",
        "Autonomous 3-Way Match: Compares invoice line items against purchase orders.",
        "Scheduled Payments: Approved invoices automatically seed upcoming AP payment schedules."
    ])

    # ══════════════════════════════════════════════════════════════════════════
    # SLIDE 10: SYSTEM SCREENSHOTS — BANK RECONCILIATION & SIMILARITY
    # ══════════════════════════════════════════════════════════════════════════
    s10 = prs.slides.add_slide(blank_layout)
    set_slide_bg(s10, COLOR_BG_LIGHT)
    add_header(s10, "System Walkthrough: Autonomous Bank Reconciliation")
    
    img_path = "docs/screenshots/05_bank_reconciliation.png"
    if os.path.exists(img_path):
        s10.shapes.add_picture(img_path, Inches(0.8), Inches(1.5), width=Inches(7.8))
        
    add_bullet_card(s10, 8.9, 1.5, 3.6, 5.3, "Reconciliation Features", [
        "Real Statement Ingestion: Ingests multi-format CSV, JSON, and raw TXT bank feeds.",
        "Bi-Gram TF-IDF Matching: Reconciles disparate banking codes with internal invoice records.",
        "Match Confidence Meter: Explains match decisions with exact numerical confidence scores.",
        "Relational Explanations: Discovers split payments and deposits via Neo4j graph traversals."
    ])

    # ══════════════════════════════════════════════════════════════════════════
    # SLIDE 11: SYSTEM SCREENSHOTS — FRAUD INVESTIGATION & RISK SENTINEL
    # ══════════════════════════════════════════════════════════════════════════
    s11 = prs.slides.add_slide(blank_layout)
    set_slide_bg(s11, COLOR_BG_LIGHT)
    add_header(s11, "System Walkthrough: Fraud Investigation & Anomaly Sentinel")
    
    img_path = "docs/screenshots/06_fraud_risk.png"
    if os.path.exists(img_path):
        s11.shapes.add_picture(img_path, Inches(0.8), Inches(1.5), width=Inches(7.8))
        
    add_bullet_card(s11, 8.9, 1.5, 3.6, 5.3, "Fraud Defense Features", [
        "Isolation Forest Scoring: Evaluates multi-dimensional statistical variance on invoice amounts.",
        "Structuring Detection: Automatically flags amounts placed just below reporting thresholds (₹4,950 vs ₹5,000).",
        "Typosquatting Identification: Regex & Levenshtein heuristics catch brand impersonation (e.g. Micr0s0ft).",
        "Actionable Recommendations: Synthesizes concrete mitigation guidance for human reviewers."
    ])

    # ══════════════════════════════════════════════════════════════════════════
    # SLIDE 12: SYSTEM SCREENSHOTS — HUMAN-IN-THE-LOOP APPROVALS
    # ══════════════════════════════════════════════════════════════════════════
    s12 = prs.slides.add_slide(blank_layout)
    set_slide_bg(s12, COLOR_BG_LIGHT)
    add_header(s12, "System Walkthrough: Human-in-the-Loop Approvals Queue")
    
    img_path = "docs/screenshots/07_approvals.png"
    if os.path.exists(img_path):
        s12.shapes.add_picture(img_path, Inches(0.8), Inches(1.5), width=Inches(7.8))
        
    add_bullet_card(s12, 8.9, 1.5, 3.6, 5.3, "Approval Governance", [
        "Escalation Hub: Unified queue for high-materiality invoices, borderline expenses, and fraud alerts.",
        "RBAC Verification: Strictly enforced role checks (Admin/Finance Manager); unprivileged users blocked.",
        "Explainable Evidence: Full AI reasoning and policy excerpts displayed to reviewer.",
        "One-Click Actions: Approve, Reject (with mandatory audit note), or Delegate to colleague."
    ])

    # ══════════════════════════════════════════════════════════════════════════
    # SLIDE 13: SYSTEM SCREENSHOTS — SUPER ADMIN FLEET & SYSTEM HEALTH
    # ══════════════════════════════════════════════════════════════════════════
    s13 = prs.slides.add_slide(blank_layout)
    set_slide_bg(s13, COLOR_BG_LIGHT)
    add_header(s13, "System Walkthrough: Platform Telemetry & System Health")
    
    img_path = "docs/screenshots/12_system_health.png"
    if os.path.exists(img_path):
        s13.shapes.add_picture(img_path, Inches(0.8), Inches(1.5), width=Inches(7.8))
        
    add_bullet_card(s13, 8.9, 1.5, 3.6, 5.3, "Infrastructure Telemetry", [
        "Multi-Service Heartbeats: Live pings for Node.js API, FastAPI ML Engine, MongoDB, Redis, and Neo4j.",
        "Resource Utilization: Real-time memory, CPU load, and network telemetry.",
        "Database Persistence Stats: Node counts, relationship counts, and active connections.",
        "Multi-Tenant Directory: Central management of client organizations and subscription quotas."
    ])

    # ══════════════════════════════════════════════════════════════════════════
    # SLIDE 14: CONCLUSION & PROJECT IMPACT
    # ══════════════════════════════════════════════════════════════════════════
    s14 = prs.slides.add_slide(blank_layout)
    set_slide_bg(s14, COLOR_BG_DARK)
    
    tb = s14.shapes.add_textbox(Inches(1.0), Inches(0.8), Inches(11.3), Inches(1.0))
    tf = tb.text_frame
    p0 = tf.paragraphs[0]
    p0.text = "CONCLUSION & TECHNICAL SUMMARY"
    p0.font.size = Pt(28)
    p0.font.bold = True
    p0.font.color.rgb = COLOR_WHITE
    
    add_bullet_card(s14, 1.0, 2.0, 5.4, 4.8, "Project Achievements", [
        "Working End-to-End System: Developed, verified, and demonstrated a full multi-agent financial operations platform.",
        "Measured +4.58% F1 Improvement: Outperformed competitive enterprise rule baselines (95.05% vs 90.47% F1) across 612 noisy labelled cases.",
        "100% Privacy Compliance: Realized on-premises intelligence using local Qwen 2.5 7B LLM via Ollama — zero sensitive data egress.",
        "Audited Security: Verified strict tenant data isolation and RBAC role authorization across all endpoints."
    ], bg_color=RGBColor(30, 41, 59), border_color=COLOR_PRIMARY)
    
    add_bullet_card(s14, 6.9, 2.0, 5.4, 4.8, "Future Work & Commercial Roadmap", [
        "Live ERP Direct Sync: Scheduled integration of OAuth 2.0 connectors for QuickBooks, Xero, and SAP ERP.",
        "Reinforcement Learning from Human Feedback (RLHF): Continual fine-tuning of Qwen policy reasoning from manager approvals.",
        "Automated Tax Compliance: Dynamic GST/VAT calculation and e-invoice portal verification.",
        "Multi-Modal OCR Fine-Tuning: On-device visual document transformer models for complex hand-written receipts."
    ], bg_color=RGBColor(30, 41, 59), border_color=COLOR_ACCENT)

    prs.save(output_path)
    print(f"Successfully generated review presentation: {output_path}")

if __name__ == "__main__":
    out_file = sys.argv[1] if len(sys.argv) > 1 else "../Talfyn_AI_Project_Review_Slides.pptx"
    build_presentation(out_file)

