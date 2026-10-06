# TALFYN AI
## Product Requirements Document

**Product:** Talfyn AI  
**Product Type:** Agentic AI Platform for Financial Operations  
**Document Purpose:** Master product, UX, functional and architectural reference for frontend and application development.

---

# IMPORTANT IMPLEMENTATION INSTRUCTION

This document is the primary product reference for Talfyn AI.

The application must be implemented according to the requirements defined here. Do not invent additional modules, roles, navigation items, workflows or features unless they are required for usability, security or technical correctness.

The product consists of three logical layers:

1. **Talfyn Frontend** — web interface used by Talfyn administrators and customer-company users.
2. **Talfyn Application Backend** — authentication, authorization, company data, finance data, workflows, documents, approvals, audit logs and API orchestration.
3. **AI/ML Service** — separate service responsible for the AI models, agents, orchestration, RAG, embeddings and AI reasoning.

The frontend must communicate with the application backend through APIs.

The frontend must NOT directly communicate with or execute the AI model.

The application backend communicates with the separate AI/ML service when AI processing is required.

The AI/ML implementation must remain replaceable. The frontend must not depend on a specific LLM, model provider or ML framework.

---

# PART 1 — TALFYN AI PRODUCT OVERVIEW

## 1. Product Definition

Talfyn AI is a finance-oriented Agentic AI platform designed to automate and optimize repetitive and exception-heavy financial operations.

The system is designed around specialized AI agents capable of processing financial information, investigating exceptions, recommending actions and escalating situations requiring human judgment.

The proposed system contains six specialized agents:

1. Invoice Processing Agent
2. Expense Management Agent
3. Bank Reconciliation Agent
4. Payment Follow-up Agent
5. Fraud Investigation Agent
6. Financial Reporting Agent

A central orchestrator coordinates these agents.

A shared Finance Intelligence Layer provides financial context, company policies, historical information and relevant documents.

Human-in-the-loop controls are used for low-confidence, high-risk or otherwise sensitive decisions.

The system follows the conceptual intelligence loop:

**Understand → Plan → Investigate → Act → Verify → Escalate / Continue**

This product definition follows the proposed architecture and methodology of the Talfyn AI project.

---

# 2. Product Purpose

Traditional financial automation systems generally perform predefined tasks but struggle when information is incomplete, inconsistent or anomalous.

Talfyn is designed to move beyond simple task automation.

The goal is to allow the system to:

- understand financial information,
- identify exceptions,
- investigate relevant records,
- use company policies and historical context,
- recommend appropriate actions,
- perform permitted actions,
- verify outcomes,
- maintain evidence and audit history,
- and involve humans when required.

Talfyn should therefore be presented as an **intelligent financial operations platform**, not simply as a chatbot.

---

# 3. Target Customers

Talfyn is designed as a multi-company platform.

Potential customer organizations include:

- Small and medium businesses
- Growing companies
- Finance departments
- Accounting teams
- Organizations with repetitive finance workflows
- Companies using accounting/ERP systems
- Organizations requiring stronger financial monitoring and auditability

Each customer company must have isolated data, users, configurations, documents, policies, AI tasks and audit history.

---

# 4. Core Product Principles

Talfyn must follow these principles:

### 4.1 AI assists operations

AI should automate suitable work but should not blindly make irreversible financial decisions.

### 4.2 Human control

High-risk, low-confidence or sensitive situations must be capable of being escalated to authorized humans.

### 4.3 Explainable decisions

The system should provide useful decision summaries, findings and evidence instead of presenting unexplained AI outputs.

### 4.4 Auditability

Important actions must be recorded.

### 4.5 Company isolation

One company's information must never be exposed to another company.

### 4.6 Role-based access

Users must only access functionality permitted by their role.

### 4.7 Replaceable AI

The application must not be tightly coupled to one model.

### 4.8 Clean UX

The interface should prioritize clarity, workflow efficiency and professional financial-product usability over excessive visual decoration.

---

# 5. Six AI Agents

## 5.1 Invoice Processing Agent

Responsibilities:

- Receive invoice documents.
- Extract invoice information.
- Identify vendor.
- Extract invoice number.
- Extract dates.
- Extract amounts and taxes.
- Compare invoice information with purchase orders.
- Validate vendor information.
- Identify mismatches.
- Investigate missing or inconsistent information.
- Produce findings.
- Recommend approval, correction, rejection or human review.
- Escalate unresolved or low-confidence cases.

---

## 5.2 Expense Management Agent

Responsibilities:

- Process employee expenses.
- Read receipts and supporting documents.
- Compare expenses with company policies.
- Identify policy violations or ambiguities.
- Identify unusual or high-value expenses.
- Produce findings.
- Recommend approval, rejection or review.
- Escalate ambiguous or high-risk cases.

---

## 5.3 Bank Reconciliation Agent

Responsibilities:

- Process bank transactions.
- Match transactions against ledger records.
- Identify unmatched transactions.
- Investigate differences.
- Identify possible causes.
- Recommend reconciliation actions.
- Escalate persistent unexplained differences.

---

## 5.4 Payment Follow-up Agent

Responsibilities:

- Identify upcoming and overdue payments.
- Monitor payment status.
- Track follow-up activity.
- Recommend or perform permitted reminders.
- Identify disputed payments.
- Escalate non-response or disputed situations.

---

## 5.5 Fraud Investigation Agent

Responsibilities:

- Identify suspicious transactions or financial patterns.
- Gather relevant records.
- Analyze risk indicators.
- Produce evidence and investigation summaries.
- Recommend investigation actions.
- Escalate suspected fraud and high-risk cases.

The AI must not independently make irreversible accusations or punitive decisions.

---

## 5.6 Financial Reporting Agent

Responsibilities:

- Aggregate financial information.
- Produce summaries.
- Identify trends.
- Generate financial metrics.
- Identify inconsistencies in source data.
- Produce reporting insights.
- Escalate source inconsistencies that could affect reliability.

---

# 6. Central Orchestrator

The orchestrator coordinates AI tasks.

Responsibilities:

- Receive an AI task.
- Understand the task.
- Identify the appropriate agent.
- Create an execution plan.
- Provide relevant context.
- Coordinate tools and agents.
- Track execution.
- Receive agent results.
- Verify the result.
- Determine whether escalation is required.
- Return a structured result.

The orchestrator must not expose internal chain-of-thought to users.

The frontend should receive only a concise, auditable explanation of the result.

---

# 7. Finance Intelligence Layer

The Finance Intelligence Layer provides contextual information to agents.

Potential information sources:

- Company policies
- Financial documents
- Historical records
- Vendor information
- Purchase orders
- Invoices
- Expense policies
- Accounting information
- Bank information
- Business documents

The layer may use:

- Retrieval-Augmented Generation
- Vector search
- Embeddings
- Structured database queries
- Historical information
- Business rules

The implementation may evolve independently from the frontend.

---

# 8. Human-in-the-Loop

Talfyn must support human intervention.

A task may be:

- Automatically completed
- Awaiting review
- Escalated
- Approved
- Rejected
- Failed
- Reprocessed

The system should provide the human reviewer with:

- Original record
- Supporting documents
- Relevant findings
- Validation results
- Risk level
- AI recommendation
- Decision reason
- Available actions
- Previous activity

The human decision must be recorded in the audit history.

---

# 9. High-Level Architecture

```text
USER
  |
  v
TALFYN FRONTEND
  |
  | HTTPS / REST API
  v
APPLICATION BACKEND
  |
  +-- Authentication
  +-- Authorization
  +-- Companies
  +-- Users
  +-- Finance Data
  +-- Documents
  +-- Approvals
  +-- Audit Logs
  +-- AI Task Management
  |
  | AI API
  v
AI / ML SERVICE
  |
  +-- Orchestrator
  +-- Invoice Agent
  +-- Expense Agent
  +-- Bank Agent
  +-- Payment Agent
  +-- Fraud Agent
  +-- Reporting Agent
  +-- RAG
  +-- Embeddings
  +-- LLM
```

---

# 10. Technology Direction

### Frontend

React.js  with angular framework

### Application Backend

Python + FastAPI.

### AI / Agent Layer

Python-based implementation.

LangGraph/LangChain may be used where appropriate.

### Database

mongodb

### Vector Database

A suitable vector database or mongodb.

### Documents

Object/file storage rather than storing large files directly inside database records.

### Authentication

Secure session/token-based authentication with role-based authorization.

### Deployment

Frontend and application backend may be deployed independently.

The AI/ML service must be independently deployable.

---

# 11. Product-Level Data Entities

The application should be designed around these major entities:

```text
Companies
Users
Roles
Permissions
Departments

Vendors
Invoices
Invoice Items
Purchase Orders
Purchase Order Items
Expenses
Expense Items
Bank Accounts
Bank Transactions
Ledger Entries
Payments

Documents
Document Versions

AI Agents
AI Tasks
AI Task Events
AI Findings
AI Recommendations
AI Executions
AI Tool Calls
AI Escalations

Approval Requests
Approval Steps
Approval Actions

Risk Alerts
Fraud Investigations
Investigation Evidence

Knowledge Sources
Knowledge Documents
Knowledge Chunks
Knowledge Embeddings

Notifications
Payment Follow-ups

Audit Logs
System Events

Plans
Subscriptions
Usage Records
```

Every company-owned business entity must be associated with a `company_id`.

---

# 12. Product Status Model

The application should use consistent statuses.

### Generic task statuses

```text
pending
processing
completed
needs_review
escalated
failed
cancelled
```

### Approval statuses

```text
pending
approved
rejected
delegated
cancelled
```

### Risk levels

```text
low
medium
high
critical
```

Do not create different terminology for the same concept in different modules.

---

# PART 2 — TALFYN SUPER ADMIN PORTAL

# 13. Purpose

The Talfyn Super Admin Portal is used by the Talfyn platform operator.

It manages:

- Customer companies
- Customer users
- AI agents
- AI activity
- Knowledge infrastructure
- Integrations
- Platform usage
- System health
- Audit activity
- Support
- Platform settings

The Super Admin Portal is separate from the customer-company portal.

---

# 14. Super Admin Roles

## 14.1 Super Admin

Full platform access.

Can:

- Manage companies
- Manage users
- Manage platform configuration
- View AI activity
- Configure agents
- View system health
- Manage plans
- View audit logs
- Manage support
- Manage platform settings

## 14.2 Operations Admin

Can:

- Manage companies
- Manage users
- View usage
- Manage support
- View system health
- View operational activity

Cannot modify critical AI/system configuration unless explicitly permitted.

## 14.3 Platform Analyst

Can:

- View companies
- View usage
- View AI activity
- View analytics
- View system health
- View audit records

Primarily read-only.

---

# 15. Super Admin Authentication

Routes:

```text
/admin/login
/admin/forgot-password
/admin/reset-password
/admin/verify
/admin
```

Login fields:

- Email
- Password

Optional later:

- MFA

Authentication errors must be clear but must not reveal sensitive security information.

---

# 16. Super Admin Navigation

```text
Dashboard

Companies
Users

AI Agents
AI Activity
Knowledge Base
Integrations

Plans & Usage

System Health
Audit Logs
Support

Settings
```

The navigation should remain clean and grouped logically.

---

# 17. Super Admin Dashboard

## Overview Cards

Display:

- Total Companies
- Active Companies
- Total Users
- Documents Processed
- AI Tasks
- Tasks Requiring Review
- High-Risk Alerts
- Failed Tasks

## AI Agent Activity

Display activity for:

- Invoice Agent
- Expense Agent
- Bank Reconciliation Agent
- Payment Follow-up Agent
- Fraud Investigation Agent
- Financial Reporting Agent

## Recent Activity

Display:

- Company
- User/system
- Activity
- Module
- Time
- Status

## System Health

Display:

- Application Backend
- Database
- AI Service
- Model Service
- Storage
- External Integrations

---

# 18. Companies

Route:

```text
/admin/companies
```

## Company List

Columns:

- Company
- Plan
- Status
- Users
- Documents
- AI Tasks
- Created Date
- Last Activity
- Actions

Actions:

- View
- Edit
- Activate
- Suspend
- Support Access

## Company Detail

Tabs:

```text
Overview
Users
Agents
Usage
Documents
Integrations
Policies
Activity
Billing
```

### Overview

Show:

- Company information
- Current plan
- Account status
- User count
- Usage
- Recent activity

### Users

Show company users.

Actions:

- View
- Suspend
- Activate
- Change role

### Agents

Show which Talfyn agents are enabled.

### Usage

Show:

- AI tasks
- Documents
- Storage
- User count
- Processing usage

### Documents

Show company document activity.

### Integrations

Show connected services.

### Policies

Show company-level policy configuration status.

### Activity

Show company audit/activity.

### Billing

Show subscription information.

---

# 19. Super Admin Users

Route:

```text
/admin/users
```

Tabs:

```text
All
Active
Invited
Suspended
```

Filters:

- Company
- Role
- Status

Actions:

- View
- Invite
- Suspend
- Activate
- Change role

---

# 20. AI Agents

Route:

```text
/admin/agents
```

Agent list:

```text
Invoice Processing
Expense Management
Bank Reconciliation
Payment Follow-up
Fraud Investigation
Financial Reporting
```

Agent detail tabs:

```text
Overview
Configuration
Tools
Knowledge
Rules
Performance
Activity
```

The Super Admin should be able to inspect agent configuration without exposing model chain-of-thought.

---

# 21. AI Activity

Route:

```text
/admin/ai-activity
```

Filters:

- Company
- Agent
- Status
- Risk
- Date
- Human Review

Table:

- Task ID
- Company
- Agent
- Entity
- Status
- Risk
- Processing Time
- Created
- Completed

## AI Task Detail

Tabs:

```text
Input
Execution Summary
Findings
Actions
Recommendation
Verification
Escalation
Audit
```

Display a concise decision explanation.

Never display hidden chain-of-thought.

---

# 22. Knowledge Base

Route:

```text
/admin/knowledge
```

Tabs:

```text
Documents
Policies
Finance Rules
Historical Records
Index Status
```

Actions:

- Upload
- Search
- View
- Re-index
- Archive
- Delete

Display indexing status and errors.

---

# 23. Integrations

Route:

```text
/admin/integrations
```

Categories:

```text
Accounting / ERP
Banking
Email
Storage
Webhooks
API
```

Each integration should display:

- Status
- Provider
- Connected date
- Last synchronization
- Error status

---

# 24. Plans & Usage

Routes:

```text
/admin/plans
/admin/usage
```

Plans should support:

- User limits
- Document limits
- AI usage
- Storage
- Enabled agents
- Feature availability

Billing implementation may be added later.

---

# 25. System Health

Route:

```text
/admin/system-health
```

Components:

```text
Application API
Database
AI Service
Model Service
Vector Database
Storage
Queue
External APIs
```

Each component:

- Status
- Last checked
- Response time
- Error information where applicable

---

# 26. Audit Logs

Route:

```text
/admin/audit-logs
```

Filters:

- User
- Company
- Action
- Resource
- Date
- Result

Fields:

- User
- Action
- Resource
- Description
- Timestamp
- IP
- Result

Audit records must not be casually editable or deletable through the normal UI.

---

# 27. Support

Route:

```text
/admin/support
```

Tabs:

```text
Open
In Progress
Resolved
```

Support record:

- Company
- User
- Issue
- Priority
- Status
- Created
- Assigned To
- Resolution

---

# 28. Super Admin Settings

Tabs:

```text
Profile
Security
Notifications
Platform
AI Configuration
```

Critical system settings should require appropriate permissions.

---

# PART 3 — COMPANY ADMIN / COMPANY PORTAL

# 29. Purpose

The Company Portal is the operational interface used by a customer organization.

It allows authorized users to:

- Manage financial information
- Upload documents
- Process invoices
- Manage expenses
- Reconcile bank transactions
- Monitor payments
- Investigate risks
- Review reports
- Approve AI recommendations
- Manage company policies
- Manage users
- Review audit activity

---

# 30. Company Roles

## Company Owner

Full company-level access.

## Finance Admin

Finance operations + configuration.

## Finance Manager

Finance operations + approvals.

## Accountant

Daily finance processing.

## Reviewer

Review assigned exceptions and AI recommendations.

## Auditor

Read-only access to relevant records and audit history.

## Employee

Limited access, primarily expense submission and personal records.

The backend must enforce permissions. Hiding a frontend button is not sufficient security.

---

# 31. Company Authentication

Routes:

```text
/login
/forgot-password
/verify
/reset-password
/invitation
/setup
```

After successful authentication:

```text
Company User → Company Dashboard
```

The dashboard and navigation must be generated according to role.

---

# 32. Company Navigation

Primary navigation:

```text
Dashboard
Inbox

Invoices
Expenses
Bank Reconciliation
Payments
Fraud & Risk
Reports

Approvals

Documents
Knowledge & Policies
Integrations

Team
Audit Trail

Settings
```

Some modules may be hidden or read-only depending on role.

---

# 33. Company Dashboard

## Overview Cards

```text
Pending Approvals
Invoices Processed
Unmatched Transactions
Overdue Payments
Expenses Awaiting Review
Risk Alerts
```

## Finance Operations

Display summaries for:

- Invoices
- Expenses
- Bank reconciliation
- Payments

## AI Activity

Display:

- Processing
- Completed
- Needs Review
- Escalated
- Failed

## Attention Required

Show actionable items.

Examples:

- Invoice requires review
- Bank transaction unmatched
- Expense violates policy
- Suspicious transaction detected
- Payment overdue

## Recent Activity

Show latest important actions.

---

# 34. Inbox

Route:

```text
/inbox
```

Purpose:

Central workspace for exceptions and tasks requiring attention.

Tabs:

```text
All
Needs Review
Assigned to Me
High Risk
Escalated
Completed
```

Filters:

- Agent
- Risk
- Status
- Date
- Assigned user

Table:

- Task
- Type
- Agent
- Reference
- Risk
- Status
- Assigned To
- Created

Clicking an item opens the relevant detail workflow.

---

# 35. Invoices

Route:

```text
/invoices
```

Tabs:

```text
All
Needs Review
Approved
Rejected
Exceptions
Processed
```

Actions:

- Upload Invoice
- Bulk Upload
- Search
- Filter
- Export

## Invoice Detail

Sections:

```text
Invoice Information
Vendor
Purchase Order
Extracted Data
Validation
Mismatch Analysis
AI Recommendation
Documents
Approval History
Audit History
```

Actions:

```text
Approve
Reject
Request Information
Send for Review
Reprocess
```

Actions must depend on role and workflow status.

---

# 36. Expenses

Route:

```text
/expenses
```

Tabs:

```text
All
Pending Review
Approved
Rejected
Exceptions
Policy Violations
```

Expense detail:

```text
Employee
Date
Category
Amount
Receipt
Policy Check
AI Validation
Findings
Recommendation
Approval History
Audit History
```

Actions:

```text
Approve
Reject
Request Information
Escalate
```

---

# 37. Bank Reconciliation

Route:

```text
/bank-reconciliation
```

Tabs:

```text
Overview
Transactions
Matched
Unmatched
Exceptions
History
```

Transaction detail:

```text
Bank Transaction
Ledger Entry
Matching Result
Confidence
Difference
Investigation
Recommendation
History
```

Actions:

```text
Match
Unmatch
Create Adjustment
Mark Resolved
Escalate
```

---

# 38. Payments

Route:

```text
/payments
```

Tabs:

```text
All
Upcoming
Due
Overdue
Follow-up
Disputed
Completed
```

Payment detail:

```text
Invoice
Vendor
Amount
Due Date
Payment History
Communication History
AI Follow-up Recommendation
```

Actions:

```text
Send Reminder
Schedule Reminder
Mark Contacted
Mark Disputed
Escalate
```

---

# 39. Fraud & Risk

Route:

```text
/fraud-risk
```

Tabs:

```text
Risk Overview
Alerts
Investigations
Resolved
Escalated
```

Risk levels:

```text
Low
Medium
High
Critical
```

Investigation detail:

```text
Alert
Transaction
Why Flagged
Related Transactions
Evidence
Risk Indicators
AI Investigation Summary
Recommended Action
Investigation History
```

Actions:

```text
Investigate
Assign
Escalate
Mark Resolved
Dismiss
```

AI output must be treated as investigation assistance, not an unquestionable verdict.

---

# 40. Reports

Route:

```text
/reports
```

Tabs:

```text
Overview
Income & Expenses
Cash Flow
Payables
Receivables
Expense Analysis
Reconciliation
Risk
AI Insights
```

Controls:

- Date range
- Department
- Category
- Status

Actions:

- Generate
- Export PDF
- Export Excel

---

# 41. Approvals

Route:

```text
/approvals
```

Tabs:

```text
Pending
Approved
Rejected
Delegated
My Approvals
```

Approval item:

```text
Request
Amount
Agent
Risk
Reason
Requested By
Requested At
```

Actions:

```text
Approve
Reject
Request Information
Delegate
```

Every approval action must create an audit event.

---

# 42. Documents

Route:

```text
/documents
```

Categories:

```text
All
Invoices
Receipts
Purchase Orders
Bank Statements
Policies
Reports
Other
```

Actions:

```text
Upload
Search
Preview
Download
Archive
Delete
```

Document deletion must respect permissions and retention requirements.

---

# 43. Knowledge & Policies

Route:

```text
/knowledge
```

Tabs:

```text
Company Policies
Finance Policies
Expense Rules
Approval Rules
Vendor Rules
Documents
```

Actions:

- Upload
- View
- Update
- Archive
- Search

The purpose is to provide company-specific information that the AI service can retrieve when processing tasks.

---

# 44. Integrations

Route:

```text
/integrations
```

Categories:

```text
Accounting / ERP
Bank
Email
Storage
Webhooks
API
```

Display:

- Connection status
- Provider
- Last synchronization
- Errors

Only authorized roles may configure integrations.

---

# 45. Team

Route:

```text
/team
```

Tabs:

```text
Users
Roles
Invitations
Departments
Approval Rules
```

Actions:

- Invite
- Edit
- Change role
- Suspend
- Activate

---

# 46. Audit Trail

Route:

```text
/audit
```

Filters:

- User
- Module
- Action
- Entity
- Date

Display:

```text
Who
What
Entity
When
Result
Details
```

Examples:

```text
Ravi approved invoice INV-1024
```

```text
Priya rejected expense EXP-501
```

```text
Invoice Agent flagged invoice INV-1024
```

---

# 47. Company Settings

Route:

```text
/settings
```

Tabs:

```text
Company
Profile
Security
Notifications
AI Preferences
Approval Rules
Risk Rules
Data & Privacy
```

---

# 48. AI RESULT CONTRACT

The frontend must never depend on free-form AI text.

AI responses should be structured.

Example:

```json
{
  "task_id": "task_001",
  "status": "needs_review",
  "agent": "invoice_processing",
  "entity_type": "invoice",
  "entity_id": "invoice_001",
  "risk_level": "medium",

  "result": {
    "summary": "Invoice amount does not match the purchase order.",
    "confidence": 0.94
  },

  "findings": [
    {
      "type": "amount_mismatch",
      "severity": "medium",
      "title": "Amount mismatch",
      "description": "Invoice total differs from purchase order total.",
      "evidence": {
        "invoice_amount": 25000,
        "purchase_order_amount": 20500
      }
    }
  ],

  "recommendation": {
    "action": "human_review",
    "reason": "Amount mismatch requires authorized review.",
    "requires_human_approval": true
  }
}
```

The exact internal model output can differ.

The application backend should normalize AI output into a stable contract before returning it to the frontend.

---

# 49. Frontend ↔ Backend Boundary

Frontend responsibilities:

- Display UI
- Collect user input
- Validate basic input
- Upload files
- Call APIs
- Display loading states
- Display errors
- Display AI results
- Display workflows
- Enforce UI-level permissions

Backend responsibilities:

- Authentication
- Authorization
- Data validation
- Database operations
- File management
- Business rules
- AI task creation
- AI service communication
- Approval enforcement
- Audit logging
- Security

---

# 50. Backend ↔ AI/ML Boundary

Application backend sends:

```text
task_id
company_id
agent
entity_type
entity_id
relevant data
document references
company policy context
requested operation
```

AI service returns:

```text
task_id
status
agent
summary
findings
confidence
risk level
recommendation
requires human approval
structured extracted data
```

The AI service should not directly modify arbitrary application database records.

The application backend remains the authoritative layer for business data and permissions.

---

# 51. Database — Initial Schema

## companies

```text
id
name
legal_name
industry
email
phone
address
country
currency
timezone
status
created_at
updated_at
```

## users

```text
id
company_id
name
email
password_hash
status
last_login_at
created_at
updated_at
```

## roles

```text
id
name
scope
created_at
```

## permissions

```text
id
name
description
```

## user_roles

```text
id
user_id
role_id
```

---

## vendors

```text
id
company_id
name
email
phone
tax_id
address
status
created_at
updated_at
```

## invoices

```text
id
company_id
vendor_id
purchase_order_id
invoice_number
invoice_date
due_date
subtotal
tax
total_amount
currency
status
document_id
created_at
updated_at
```

## invoice_items

```text
id
invoice_id
description
quantity
unit_price
tax
total
```

## purchase_orders

```text
id
company_id
vendor_id
po_number
po_date
total_amount
status
document_id
created_at
updated_at
```

## expenses

```text
id
company_id
user_id
category
amount
currency
expense_date
description
status
document_id
created_at
updated_at
```

## bank_accounts

```text
id
company_id
name
account_identifier
bank_name
currency
status
created_at
updated_at
```

## bank_transactions

```text
id
company_id
bank_account_id
transaction_date
description
amount
transaction_type
reference
reconciliation_status
created_at
updated_at
```

## payments

```text
id
company_id
invoice_id
amount
payment_date
status
reference
created_at
updated_at
```

---

# 52. AI Tables

## ai_agents

```text
id
name
agent_key
description
status
version
created_at
updated_at
```

## ai_tasks

```text
id
company_id
agent_id
entity_type
entity_id
status
priority
risk_level
created_at
started_at
completed_at
error_message
```

## ai_findings

```text
id
ai_task_id
type
severity
title
description
evidence
confidence
created_at
```

## ai_recommendations

```text
id
ai_task_id
action
reason
risk_level
requires_human_approval
status
created_at
```

## ai_task_events

```text
id
ai_task_id
event_type
description
metadata
created_at
```

---

# 53. Document Tables

## documents

```text
id
company_id
name
type
storage_key
mime_type
size
status
uploaded_by
created_at
updated_at
```

## document_versions

```text
id
document_id
version
storage_key
created_by
created_at
```

---

# 54. Approval Tables

## approval_requests

```text
id
company_id
entity_type
entity_id
requested_by
status
priority
created_at
completed_at
```

## approval_steps

```text
id
approval_request_id
step_order
role
status
assigned_to
created_at
completed_at
```

## approval_actions

```text
id
approval_request_id
approval_step_id
user_id
action
comment
created_at
```

---

# 55. Risk / Investigation Tables

## risk_alerts

```text
id
company_id
entity_type
entity_id
risk_level
title
description
status
created_at
resolved_at
```

## fraud_investigations

```text
id
company_id
risk_alert_id
assigned_to
status
summary
created_at
updated_at
```

## investigation_evidence

```text
id
investigation_id
type
reference
description
created_at
```

---

# 56. Knowledge Tables

## knowledge_sources

```text
id
company_id
name
type
status
created_at
updated_at
```

## knowledge_documents

```text
id
source_id
document_id
status
indexed_at
```

## knowledge_chunks

```text
id
knowledge_document_id
content
metadata
created_at
```

Embeddings may be stored in the selected vector system.

---

# 57. Audit Tables

## audit_logs

```text
id
company_id
user_id
action
entity_type
entity_id
description
metadata
ip_address
created_at
```

System-level audit records may use a nullable `company_id` when the event belongs to Talfyn platform administration.

---

# 58. Frontend State Requirements

Every major data page must support:

```text
Loading
Empty
Success
Error
Partial Data
Permission Denied
Processing
Needs Review
```

Do not show blank screens when data is unavailable.

---

# 59. AI Processing UX

When a user submits a task:

```text
Submitted
   ↓
Processing
   ↓
Analyzing
   ↓
Validation
   ↓
Result
```

For long-running tasks, use a task ID and polling or an appropriate real-time mechanism.

The UI must never freeze while waiting for a long AI operation.

---

# 60. File Upload UX

Uploads must display:

- File name
- File type
- File size
- Upload progress
- Upload success
- Upload failure
- Retry
- Remove

Supported document types should be configurable.

---

# 61. Responsive Design

The application must work on:

- Desktop
- Laptop
- Tablet
- Mobile

However, finance-heavy tables should prioritize desktop usability.

On mobile:

- Tables may become cards.
- Secondary columns may be hidden.
- Actions may move into menus.
- Forms must remain usable.

Do not simply shrink desktop tables onto mobile.

---

# 62. Design Direction

Talfyn should feel like a serious modern financial operations product.

Design principles:

- Clean
- Professional
- Trustworthy
- Data-focused
- Premium but restrained
- Clear hierarchy
- Strong readability
- Minimal unnecessary decoration
- Consistent spacing
- Consistent component behavior

Avoid:

- Excessive gradients
- Overloaded dashboards
- Excessive animation
- Decorative AI graphics that do not communicate information
- Unnecessary cards for every small piece of information

The UX should communicate:

**“This system understands financial operations and helps me control them.”**

---

# 63. Security Requirements

The application must support:

- Authentication
- Authorization
- Role-based access
- Company-level data isolation
- Secure password storage
- Session/token security
- API authorization
- File access control
- Audit logs
- Secure communication
- Input validation
- Server-side permission enforcement

Never rely solely on frontend permission checks.

---

# 64. Multi-Tenant Requirement

Talfyn must be designed as a multi-tenant application.

Example:

```text
Company A
 ├── Users
 ├── Invoices
 ├── Expenses
 └── AI Tasks

Company B
 ├── Users
 ├── Invoices
 ├── Expenses
 └── AI Tasks
```

Company A must never access Company B's information.

All backend queries involving company-owned resources must enforce tenant isolation.

---

# 65. Development Boundary

### Frontend developer

Responsible for:

- UI
- Routing
- Components
- Forms
- Dashboards
- Tables
- States
- API integration
- Role-based presentation

### Application backend developer

Responsible for:

- API
- Database
- Authentication
- Authorization
- Business logic
- Documents
- Approvals
- Audit
- AI service communication

### AI/ML developer

Responsible for:

- AI models
- Agent implementation
- Orchestration
- RAG
- Embeddings
- AI prompts/configuration
- AI evaluation
- Structured AI responses

---

# 66. Final Implementation Rule

Do not implement the entire six-agent AI system before establishing one complete vertical workflow.

The first end-to-end workflow should be:

```text
Login
  ↓
Company Dashboard
  ↓
Invoices
  ↓
Upload Invoice
  ↓
Application Backend
  ↓
AI Task
  ↓
Invoice Processing Agent
  ↓
Structured AI Result
  ↓
Backend
  ↓
Invoice Result UI
  ↓
Human Review
  ↓
Approval / Rejection
  ↓
Audit Log
```

Once this workflow works correctly, use the same architectural pattern to implement:

```text
Expense
Bank Reconciliation
Payment Follow-up
Fraud Investigation
Financial Reporting
```

The six-agent architecture, Finance Intelligence Layer, orchestrator and human-in-the-loop remain the core product architecture.

---

# 67. Definition of Done for Frontend Foundation

Before connecting the real AI service, the frontend should have:

- Authentication
- Role-based routing
- Super Admin portal
- Company portal
- All major navigation routes
- Dashboard layouts
- Tables
- Filters
- Detail pages
- Forms
- Upload interfaces
- Approval interfaces
- AI result interfaces
- Loading states
- Empty states
- Error states
- Permission states
- Responsive layouts
- Mock API/data layer

Use mock data initially where the backend API is not yet available.

Do not block frontend development waiting for the ML model.

---

# 68. Final System Flow

```text
                    TALFYN AI
                        |
          ┌─────────────┴─────────────┐
          |                           |
   TALFYN ADMIN                 COMPANY PORTAL
          |                           |
          └─────────────┬─────────────┘
                        |
                        v
                APPLICATION API
                        |
        ┌───────────────┼───────────────┐
        |               |               |
    PostgreSQL      Documents       AI Tasks
                                        |
                                        v
                                  AI/ML SERVICE
                                        |
                 ┌──────────────────────┼──────────────────────┐
                 |          |            |          |           |
              Invoice    Expense       Bank      Payment     Fraud
               Agent      Agent        Agent       Agent      Agent
                                        |
                                  Reporting Agent
                                        |
                                        v
                                Structured Result
                                        |
                                        v
                                Application Backend
                                        |
                          ┌─────────────┴─────────────┐
                          |                           |
                    Human Review                 Auto Action
                          |                           |
                          └─────────────┬─────────────┘
                                        |
                                        v
                                  Audit History
```

---

# 69. Important Product Limitation

Talfyn is currently a proposed product architecture and final-year project implementation.

The system must not claim that AI decisions are perfectly accurate, fully autonomous or production-certified.

AI outputs must be treated according to confidence, risk and configured business rules.

Evaluation should eventually measure metrics such as:

- Exception Resolution Rate
- Human Intervention Rate
- Processing Time
- Decision Accuracy
- Reconciliation Accuracy
- Anomaly Detection Precision/Recall/F1
- Escalation Accuracy
- Task Completion Rate
- Tool Execution Success Rate

The project should distinguish clearly between implemented functionality and future evaluation/production capabilities.