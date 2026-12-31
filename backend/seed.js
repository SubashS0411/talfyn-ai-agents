const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Models
const User = require('./models/User');
const Company = require('./models/Company');
const Invoice = require('./models/Invoice');
const Expense = require('./models/Expense');
const Approval = require('./models/Approval');
const BankTransaction = require('./models/BankTransaction');
const FraudAlert = require('./models/FraudAlert');
const Payment = require('./models/Payment');
const Policy = require('./models/Policy');
const Document = require('./models/Document');
const AdminKnowledge = require('./models/AdminKnowledge');
const AdminIntegration = require('./models/AdminIntegration');
const Plan = require('./models/Plan');
const PlatformSetting = require('./models/PlatformSetting');
const SupportTicket = require('./models/SupportTicket');
const AuditLog = require('./models/AuditLog');
const Report = require('./models/Report');

async function seedDatabase(targetUri, label) {
  try {
    console.log(`\nConnecting to ${label}...`);
    await mongoose.connect(targetUri, { serverSelectionTimeoutMS: 5000 });
    console.log(`Connected to ${label}. Clearing old collections...`);

    await Promise.all([
      User.deleteMany({}),
      Company.deleteMany({}),
      Invoice.deleteMany({}),
      Expense.deleteMany({}),
      Approval.deleteMany({}),
      BankTransaction.deleteMany({}),
      FraudAlert.deleteMany({}),
      Payment.deleteMany({}),
      Policy.deleteMany({}),
      Document.deleteMany({}),
      AdminKnowledge.deleteMany({}),
      AdminIntegration.deleteMany({}),
      Plan.deleteMany({}),
      PlatformSetting.deleteMany({}),
      SupportTicket.deleteMany({}),
      AuditLog.deleteMany({}),
      Report.deleteMany({})
    ]);

    // 1. COMPANIES
    console.log(`[${label}] Seeding Companies...`);
    const acmeCorp = new Company({
      _id: new mongoose.Types.ObjectId('6ae808bc184c3dc021587ae7'),
      name: 'Acme Corp',
      companyIdString: 'CMP001',
      max_employees: 15,
      status: 'active'
    });
    const techGlobal = new Company({
      _id: new mongoose.Types.ObjectId('6ae808bc184c3dc021587ae8'),
      name: 'TechGlobal Innovations',
      companyIdString: 'CMP002',
      max_employees: 25,
      status: 'active'
    });
    await Promise.all([acmeCorp.save(), techGlobal.save()]);

    // 2. USERS
    console.log(`[${label}] Seeding Users...`);
    const passwordHash = await bcrypt.hash('superadmin123', 10);
    const companyAdminHash = await bcrypt.hash('companyadmin123', 10);
    const empHash = await bcrypt.hash('employee123', 10);

    const superAdmin = new User({
      email: 'admin@talfyn.ai',
      name: 'Talfyn Super Admin',
      employeeId: 'EMP-1000',
      phone: '+1 800-555-0100',
      password_hash: passwordHash,
      role: 'Super Admin',
      company_id: null,
      status: 'active'
    });

    const acmeAdmin = new User({
      email: 'admin@acmecorp.com',
      name: 'Alex Vance',
      employeeId: 'EMP-1001',
      phone: '+1 415-555-2671',
      password_hash: companyAdminHash,
      role: 'Company Admin',
      company_id: acmeCorp._id,
      status: 'active'
    });

    const bodhi = new User({
      email: 'bodhi@acmecorp.com',
      name: 'Bodhi',
      employeeId: 'EMP-1042',
      phone: '+1 415-555-8932',
      password_hash: empHash,
      role: 'Finance Manager',
      company_id: acmeCorp._id,
      status: 'active'
    });

    const swetha = new User({
      email: 'swetha@acmecorp.com',
      name: 'Swetha',
      employeeId: 'EMP-1015',
      phone: '+1 415-555-4421',
      password_hash: empHash,
      role: 'Auditor',
      company_id: acmeCorp._id,
      status: 'active'
    });

    const kantha = new User({
      email: 'kantha@acmecorp.com',
      name: 'Kantha',
      employeeId: 'EMP-1088',
      phone: '+1 415-555-7182',
      password_hash: empHash,
      role: 'Operations Lead',
      company_id: acmeCorp._id,
      status: 'active'
    });

    const roddy = new User({
      email: 'roddy@acmecorp.com',
      name: 'Roddy',
      employeeId: 'EMP-1055',
      phone: '+1 415-555-9011',
      password_hash: empHash,
      role: 'Senior Engineer',
      company_id: acmeCorp._id,
      status: 'active'
    });

    const mathew = new User({
      email: 'mathew@acmecorp.com',
      name: 'Mathew',
      employeeId: 'EMP-1066',
      phone: '+1 415-555-9022',
      password_hash: empHash,
      role: 'Product Specialist',
      company_id: acmeCorp._id,
      status: 'active'
    });

    const dileep = new User({
      email: 'dileep@acmecorp.com',
      name: 'Dileep',
      employeeId: 'EMP-1077',
      phone: '+1 415-555-9033',
      password_hash: empHash,
      role: 'Business Analyst',
      company_id: acmeCorp._id,
      status: 'active'
    });

    const sarahFinance = bodhi;
    const daveAuditor = swetha;
    const alexEmployee = kantha;

    await User.insertMany([superAdmin, acmeAdmin, bodhi, swetha, kantha, roddy, mathew, dileep]);

    // 3. INVOICES
    console.log(`[${label}] Seeding Invoices...`);
    const now = new Date();
    const inv1 = new Invoice({
      companyId: acmeCorp._id,
      uploadedBy: acmeAdmin._id,
      fileName: 'AWS_Cloud_Invoice_Oct2026.pdf',
      fileUrl: '/uploads/sample_aws_invoice.pdf',
      status: 'needs_review',
      risk_level: 'low',
      extractedData: {
        vendor: 'Amazon Web Services Inc',
        invoiceNumber: 'AWS-2026-90412',
        amount: 14250.00,
        subtotal: 12076.27,
        taxAmount: 2173.73,
        grandTotal: 14250.00,
        date: new Date(now.getTime() - 2 * 86400000),
        poNumber: 'PO-9921',
        confidence: 0.98
      },
      findings: [
        { title: 'PO Matched', description: 'Matched with Purchase Order PO-9921 perfectly.', severity: 'info' }
      ],
      aiRecommendation: {
        action: 'Approve & Schedule',
        reason: 'Vendor verified, 3-way PO match successful with 98% OCR confidence.'
      },
      explanation: 'All line items correlate with approved cloud compute services allocation.'
    });

    const inv2 = new Invoice({
      companyId: acmeCorp._id,
      uploadedBy: sarahFinance._id,
      fileName: 'Azure_Enterprise_Agreement.pdf',
      fileUrl: '/uploads/sample_azure_invoice.pdf',
      status: 'needs_review',
      risk_level: 'medium',
      extractedData: {
        vendor: 'Microsoft Corporation',
        invoiceNumber: 'MS-AZ-88129',
        amount: 28500.00,
        subtotal: 24152.54,
        taxAmount: 4347.46,
        grandTotal: 28500.00,
        date: new Date(now.getTime() - 5 * 86400000),
        poNumber: 'PO-8840',
        confidence: 0.94
      },
      findings: [
        { title: 'Amount Variance', description: 'Total amount is 8% higher than previous 3-month average (₹26,400).', severity: 'warning' }
      ],
      aiRecommendation: {
        action: 'Manager Sign-off Required',
        reason: 'Amount variance exceeds ₹1,500 monthly threshold.'
      },
      explanation: 'High GPU compute utilization detected for AI model inference.'
    });

    const inv3 = new Invoice({
      companyId: acmeCorp._id,
      uploadedBy: acmeAdmin._id,
      fileName: 'Salesforce_Enterprise_License.pdf',
      fileUrl: '/uploads/sample_salesforce_invoice.pdf',
      status: 'approved',
      risk_level: 'low',
      extractedData: {
        vendor: 'Salesforce.com Inc',
        invoiceNumber: 'SFDC-10924',
        amount: 8200.00,
        subtotal: 6949.15,
        taxAmount: 1250.85,
        grandTotal: 8200.00,
        date: new Date(now.getTime() - 12 * 86400000),
        poNumber: 'PO-7719',
        confidence: 0.99
      },
      findings: [],
      aiRecommendation: { action: 'Auto-Approve', reason: 'Recurring contracted subscription.' },
      explanation: 'Approved under Master Services Agreement MSA-SF-2024.'
    });

    const inv4 = new Invoice({
      companyId: acmeCorp._id,
      uploadedBy: sarahFinance._id,
      fileName: 'Dell_Workstations_Q3.pdf',
      fileUrl: '/uploads/sample_dell_invoice.pdf',
      status: 'approved',
      risk_level: 'low',
      extractedData: {
        vendor: 'Dell Technologies',
        invoiceNumber: 'DELL-CORP-4402',
        amount: 45000.00,
        subtotal: 38135.59,
        taxAmount: 6864.41,
        grandTotal: 45000.00,
        date: new Date(now.getTime() - 18 * 86400000),
        poNumber: 'PO-6501',
        confidence: 0.97
      },
      findings: [],
      aiRecommendation: { action: 'Approved', reason: 'Capital expenditure authorized by CFO.' },
      explanation: 'Authorized hardware renewal for engineering department.'
    });

    const inv5 = new Invoice({
      companyId: acmeCorp._id,
      uploadedBy: alexEmployee._id,
      fileName: 'Unverified_Supplies_Co.pdf',
      fileUrl: '/uploads/sample_unverified_invoice.pdf',
      status: 'rejected',
      risk_level: 'high',
      extractedData: {
        vendor: 'Micr0s0ft Cloud LLC',
        invoiceNumber: 'FAKE-9921',
        amount: 4950.00,
        subtotal: 4950.00,
        taxAmount: 0.00,
        grandTotal: 4950.00,
        date: new Date(now.getTime() - 25 * 86400000),
        poNumber: 'PO-NONE',
        confidence: 0.65
      },
      findings: [
        { title: 'Typosquatting Detected', description: 'Vendor name resembles Microsoft with zero replacing letter O.', severity: 'danger' },
        { title: 'Structuring Anomaly', description: 'Invoice amount ₹4,950 is intentionally placed right below mandatory ₹5,000 threshold.', severity: 'danger' }
      ],
      aiRecommendation: { action: 'Reject & Investigate', reason: 'High fraud probability detected by Isolation Forest.' },
      explanation: 'Transaction quarantined and flagged for corporate compliance review.'
    });

    await Invoice.insertMany([inv1, inv2, inv3, inv4, inv5]);

    // 4. APPROVALS
    console.log(`[${label}] Seeding Approvals...`);
    const app1 = new Approval({
      companyId: acmeCorp._id,
      requestedBy: acmeAdmin._id,
      entityType: 'Invoice',
      entityId: inv1._id.toString(),
      title: 'Invoice from Amazon Web Services Inc - ₹14,250.00',
      amount: 14250.00,
      risk_level: 'low',
      aiRecommendation: 'Approve & Schedule',
      reason: '3-way PO match successful with PO-9921',
      status: 'pending'
    });

    const app2 = new Approval({
      companyId: acmeCorp._id,
      requestedBy: sarahFinance._id,
      entityType: 'Invoice',
      entityId: inv2._id.toString(),
      title: 'Invoice from Microsoft Corporation - ₹28,500.00',
      amount: 28500.00,
      risk_level: 'medium',
      aiRecommendation: 'Manager Sign-off Required',
      reason: 'Monthly amount variance +8% requires finance manager approval',
      status: 'pending'
    });

    const app3 = new Approval({
      companyId: acmeCorp._id,
      requestedBy: alexEmployee._id,
      entityType: 'Expense',
      title: 'Expense: Team Strategy Dinner - ₹3,800.00',
      amount: 3800.00,
      risk_level: 'medium',
      aiRecommendation: 'Review Exception',
      reason: 'Total exceeds daily team meal allowance policy (₹3,000 max)',
      status: 'pending'
    });

    const app4 = new Approval({
      companyId: acmeCorp._id,
      requestedBy: sarahFinance._id,
      entityType: 'Invoice',
      entityId: inv4._id.toString(),
      title: 'Invoice from Dell Technologies - ₹45,000.00',
      amount: 45000.00,
      risk_level: 'low',
      aiRecommendation: 'Approved',
      reason: 'Capital expenditure approved by CFO',
      status: 'approved',
      decisionNote: 'Authorized engineering workstations upgrade',
      decisionBy: acmeAdmin._id,
      decisionAt: new Date(now.getTime() - 17 * 86400000)
    });

    await Approval.insertMany([app1, app2, app3, app4]);

    // 5. EXPENSES
    console.log(`[${label}] Seeding Expenses...`);
    const exp1 = new Expense({
      companyId: acmeCorp._id,
      uploadedBy: sarahFinance._id,
      employeeId: 'EMP-1042',
      category: 'Travel & Accommodation',
      amount: 12500.00,
      date: new Date(now.getTime() - 3 * 86400000),
      receiptUrl: '/uploads/sample_hotel_receipt.pdf',
      status: 'approved',
      risk_level: 'low',
      policyCheck: {
        violations: [],
        confidence: 0.98,
        explanation: 'Domestic flights and hotel under ₹6,000/night cap.'
      }
    });

    const exp2 = new Expense({
      companyId: acmeCorp._id,
      uploadedBy: alexEmployee._id,
      employeeId: 'EMP-1088',
      category: 'Meals & Entertainment',
      amount: 3800.00,
      date: new Date(now.getTime() - 4 * 86400000),
      receiptUrl: '/uploads/sample_dinner_receipt.pdf',
      status: 'needs_review',
      risk_level: 'medium',
      policyCheck: {
        violations: ['Total meal expense exceeds ₹3,000 team meal per diem limit.'],
        confidence: 0.92,
        explanation: 'Claim submitted for 6 attendees; manager sign-off required.'
      }
    });

    const exp3 = new Expense({
      companyId: acmeCorp._id,
      uploadedBy: acmeAdmin._id,
      employeeId: 'EMP-1001',
      category: 'Software Subscriptions',
      amount: 1850.00,
      date: new Date(now.getTime() - 8 * 86400000),
      receiptUrl: '/uploads/sample_software_receipt.pdf',
      status: 'approved',
      risk_level: 'low',
      policyCheck: {
        violations: [],
        confidence: 0.99,
        explanation: 'Approved GitHub Enterprise team seats.'
      }
    });

    const exp4 = new Expense({
      companyId: acmeCorp._id,
      uploadedBy: sarahFinance._id,
      employeeId: 'EMP-1042',
      category: 'Office Supplies',
      amount: 18400.00,
      date: new Date(now.getTime() - 14 * 86400000),
      receiptUrl: '/uploads/sample_office_receipt.pdf',
      status: 'approved',
      risk_level: 'low',
      policyCheck: {
        violations: [],
        confidence: 0.96,
        explanation: 'Ergonomic chairs for new engineering batch.'
      }
    });

    await Expense.insertMany([exp1, exp2, exp3, exp4]);

    // 6. BANK TRANSACTIONS
    console.log(`[${label}] Seeding Bank Transactions...`);
    const bank1 = new BankTransaction({
      companyId: acmeCorp._id,
      date: new Date(now.getTime() - 1 * 86400000),
      description: 'ACH DEBIT - AMAZON WEB SERVICES CLOUD AWS-2026',
      amount: 14250.00,
      type: 'debit',
      status: 'matched',
      aiMatchConfidence: 0.98,
      aiMatchExplanation: 'Exact amount (₹14,250.00) and reference match with Invoice AWS-2026-90412.',
      matchedTo: { modelType: 'Invoice', entityId: inv1._id }
    });

    const bank2 = new BankTransaction({
      companyId: acmeCorp._id,
      date: new Date(now.getTime() - 2 * 86400000),
      description: 'INCOMING WIRE - ENTERPRISE CLIENT CONTRACT SETTLEMENT',
      amount: 85000.00,
      type: 'credit',
      status: 'matched',
      aiMatchConfidence: 0.95,
      aiMatchExplanation: 'Direct deposit matched against Accounts Receivable contract schedule.'
    });

    const bank3 = new BankTransaction({
      companyId: acmeCorp._id,
      date: new Date(now.getTime() - 3 * 86400000),
      description: 'POS DEBIT - OFFICE STATIONERY DEPOT CA 94105',
      amount: 2150.00,
      type: 'debit',
      status: 'unmatched',
      aiMatchConfidence: 0.42,
      aiMatchExplanation: 'No corresponding invoice or expense receipt found in current billing cycle.'
    });

    const bank4 = new BankTransaction({
      companyId: acmeCorp._id,
      date: new Date(now.getTime() - 4 * 86400000),
      description: 'POS DEBIT - BISTRO LE CIRQUE TEAM DINNER REF-8821',
      amount: 3800.00,
      type: 'debit',
      status: 'needs_review',
      aiMatchConfidence: 0.88,
      aiMatchExplanation: 'Matched to Expense Report #EXP-2 with policy exception note.',
      matchedTo: { modelType: 'Expense', entityId: exp2._id }
    });

    const bank5 = new BankTransaction({
      companyId: acmeCorp._id,
      date: new Date(now.getTime() - 10 * 86400000),
      description: 'ACH DEBIT - SALESFORCE.COM INC RECURRING SFDC-10924',
      amount: 8200.00,
      type: 'debit',
      status: 'matched',
      aiMatchConfidence: 0.99,
      aiMatchExplanation: 'Automatic recurring billing matched to approved Invoice SFDC-10924.',
      matchedTo: { modelType: 'Invoice', entityId: inv3._id }
    });

    await BankTransaction.insertMany([bank1, bank2, bank3, bank4, bank5]);

    // 7. PAYMENTS
    console.log(`[${label}] Seeding Payments...`);
    const pay1 = new Payment({
      companyId: acmeCorp._id,
      invoiceId: inv4._id,
      vendor: 'Dell Technologies',
      amount: 45000.00,
      dueDate: new Date(now.getTime() + 15 * 86400000),
      status: 'upcoming',
      aiFollowUpRecommendation: 'Schedule ACH transfer 3 business days before due date for early payment discount.',
      followUpCount: 0,
      followUpHistory: []
    });

    const pay2 = new Payment({
      companyId: acmeCorp._id,
      vendor: 'Apex Logistics Freight Services',
      amount: 9400.00,
      dueDate: new Date(now.getTime() - 4 * 86400000),
      status: 'overdue',
      aiFollowUpRecommendation: 'Dispatch firm automated payment notification; invoice is 4 days past net-30 terms.',
      followUpCount: 1,
      followUpHistory: [
        { action: 'reminder_sent', date: new Date(now.getTime() - 2 * 86400000), note: 'Automated polite reminder emailed to billing@apexlogistics.com' }
      ]
    });

    const pay3 = new Payment({
      companyId: acmeCorp._id,
      invoiceId: inv3._id,
      vendor: 'Salesforce.com Inc',
      amount: 8200.00,
      dueDate: new Date(now.getTime() - 10 * 86400000),
      status: 'completed',
      aiFollowUpRecommendation: 'Settled automatically via ACH direct debit.',
      followUpCount: 0,
      followUpHistory: []
    });

    const pay4 = new Payment({
      companyId: acmeCorp._id,
      vendor: 'Global Cloud Systems Duplicate Ref',
      amount: 6500.00,
      dueDate: new Date(now.getTime() - 1 * 86400000),
      status: 'disputed',
      aiFollowUpRecommendation: 'Duplicate billing inquiry opened with vendor account manager.',
      followUpCount: 1,
      followUpHistory: [
        { action: 'disputed', date: new Date(now.getTime() - 1 * 86400000), note: 'Contested duplicate subscription line item with vendor.' }
      ]
    });

    await Payment.insertMany([pay1, pay2, pay3, pay4]);

    // 8. FRAUD ALERTS
    console.log(`[${label}] Seeding Fraud Alerts...`);
    const fraud1 = new FraudAlert({
      companyId: acmeCorp._id,
      relatedTransactionId: inv5._id,
      entityType: 'Invoice',
      riskScore: 94,
      title: 'Typosquatting Vendor Anomaly: Micr0s0ft Cloud LLC',
      description: 'Vendor name contains zero character substitution mimicking approved vendor Microsoft Corporation.',
      severity: 'critical',
      status: 'open',
      recommendation: 'Block payment immediately and escalate to Corporate Security & Compliance.',
      confidence: 0.96
    });

    const fraud2 = new FraudAlert({
      companyId: acmeCorp._id,
      relatedTransactionId: inv5._id,
      entityType: 'Invoice',
      riskScore: 82,
      title: 'Structuring Pattern Detected: Transaction ₹4,950',
      description: 'Invoice amount is strategically placed ₹50 beneath mandatory ₹5,000 reporting threshold.',
      severity: 'high',
      status: 'investigating',
      recommendation: 'Audit historical claims from employee to detect repeated structuring behavior.',
      confidence: 0.89
    });

    await FraudAlert.insertMany([fraud1, fraud2]);

    // 9. POLICIES
    console.log(`[${label}] Seeding Policies...`);
    const pol1 = new Policy({
      companyId: acmeCorp._id,
      name: 'Meals & Subsistence Cap',
      content: 'Maximum ₹1,500 per day for individual meals; ₹3,000 maximum for client entertainment.',
      isActive: true
    });

    const pol2 = new Policy({
      companyId: acmeCorp._id,
      name: 'Air Travel Guidelines',
      content: 'Economy class is mandatory for domestic flights under 6 hours flight time.',
      isActive: true
    });

    const pol3 = new Policy({
      companyId: acmeCorp._id,
      name: 'Software Procurement Threshold',
      content: 'Software tool purchases exceeding ₹5,000 require IT Security approval and Finance sign-off.',
      isActive: true
    });

    await Policy.insertMany([pol1, pol2, pol3]);

    // 10. DOCUMENTS
    console.log(`[${label}] Seeding Documents...`);
    const doc1 = new Document({
      companyId: acmeCorp._id,
      name: 'Q3_Financial_Summary_2026.pdf',
      type: 'pdf',
      category: 'Reports',
      size: '2.4 MB',
      fileUrl: '/uploads/sample_report.pdf',
      uploadedBy: 'Finance Team',
      archived: false,
      date: new Date(now.getTime() - 2 * 86400000),
      notes: 'Quarterly financial overview, budget allocations, and departmental cash flow summaries.',
      data: {
        reportingQuarter: 'Q3 2026',
        totalRevenue: '₹4,850,000',
        totalExpenditure: '₹3,210,000',
        complianceNotes: 'Compliant with Indian Accounting Standards (Ind AS).'
      }
    });

    const doc2 = new Document({
      companyId: acmeCorp._id,
      name: 'Vendor_Master_Contract_2026.pdf',
      type: 'pdf',
      category: 'Contracts',
      size: '3.8 MB',
      fileUrl: '/uploads/sample_contract.pdf',
      uploadedBy: 'Legal Ops',
      archived: false,
      date: new Date(now.getTime() - 10 * 86400000),
      notes: 'Standard enterprise vendor services agreement, SLAs, and liability frameworks.',
      data: {
        contractId: 'VEND-MASTER-2026-09',
        governingLaw: 'Corporate Commercial Jurisdiction',
        paymentTerms: 'Net 30 from invoice receipt'
      }
    });

    const doc3 = new Document({
      companyId: acmeCorp._id,
      name: 'September_Bank_Statement.csv',
      type: 'csv',
      category: 'Bank Statements',
      size: '184 KB',
      fileUrl: '/uploads/sample_bank_statement.csv',
      uploadedBy: 'Finance Team',
      archived: false,
      date: new Date(now.getTime() - 5 * 86400000),
      notes: 'Automated bank statement feed import from corporate clearing account.',
      data: {
        importedTransactionsCount: 5,
        reconciledCount: 3
      }
    });

    await Document.insertMany([doc1, doc2, doc3]);

    // 11. ADMIN KNOWLEDGE
    console.log(`[${label}] Seeding Admin Knowledge...`);
    const ak1 = new AdminKnowledge({
      topic: 'GST & Corporate Tax Baseline',
      description: 'Standard 18% GST input tax credit calculation guidelines and threshold validation.',
      articles: 14
    });
    const ak2 = new AdminKnowledge({
      topic: 'Multi-Tenant Data Isolation Policy',
      description: 'Cryptographic boundary rules, company ID scoping, and row-level access control specifications.',
      articles: 8
    });
    const ak3 = new AdminKnowledge({
      topic: 'Autonomous Agent Safety Boundaries',
      description: 'HITL escalation thresholds, maximum automated approval limits, and non-bypassable guardrails.',
      articles: 12
    });
    await AdminKnowledge.insertMany([ak1, ak2, ak3]);

    // 12. ADMIN INTEGRATIONS
    console.log(`[${label}] Seeding Admin Integrations...`);
    const ai1 = new AdminIntegration({ name: 'QuickBooks Online', status: 'Future Work', companiesUsing: 0 });
    const ai2 = new AdminIntegration({ name: 'Xero Accounting', status: 'Future Work', companiesUsing: 0 });
    const ai3 = new AdminIntegration({ name: 'SAP ERP S/4HANA', status: 'Future Work', companiesUsing: 0 });
    const ai4 = new AdminIntegration({ name: 'NetSuite Cloud', status: 'Future Work', companiesUsing: 0 });
    await AdminIntegration.insertMany([ai1, ai2, ai3, ai4]);

    // 13. PLANS
    console.log(`[${label}] Seeding Plans...`);
    const plan1 = new Plan({
      name: 'Starter Tier',
      price: 99,
      subscribers: 18,
      features: ['Up to 5 Users', 'AI OCR Extraction', 'Bank Reconciliation', 'Standard Email Support']
    });
    const plan2 = new Plan({
      name: 'Professional Tier',
      price: 499,
      subscribers: 42,
      features: ['Up to 25 Users', 'Multi-Agent Autonomous Fleet', 'Isolation Forest Fraud Detection', 'Instant Graph Reconciler', 'Priority Support']
    });
    const plan3 = new Plan({
      name: 'Enterprise Tier',
      price: 1499,
      subscribers: 15,
      features: ['Unlimited Users', 'Dedicated On-Prem Ollama LLM', 'Custom ERP Connectors', 'Cryptographic Audit Trail', '24/7 Dedicated Account Manager']
    });
    await Plan.insertMany([plan1, plan2, plan3]);

    // 14. PLATFORM SETTING
    console.log(`[${label}] Seeding Platform Settings...`);
    await PlatformSetting.create({
      maintenanceMode: false,
      globalAlert: '',
      maxUploadSizeMB: 25,
      aiConfidenceThreshold: 85
    });

    // 15. SUPPORT TICKETS
    console.log(`[${label}] Seeding Support Tickets...`);
    const st1 = new SupportTicket({
      ticketId: 'TIK-8901',
      company: 'Acme Corp',
      subject: 'Bank Feed API Webhook Sync Latency',
      status: 'Open',
      priority: 'High'
    });
    const st2 = new SupportTicket({
      ticketId: 'TIK-8902',
      company: 'TechGlobal Innovations',
      subject: 'Custom Chart of Accounts Export Format',
      status: 'Resolved',
      priority: 'Medium'
    });
    await SupportTicket.insertMany([st1, st2]);

    // 16. AUDIT LOGS
    console.log(`[${label}] Seeding Audit Logs...`);
    const logs = [
      {
        companyId: acmeCorp._id,
        agent: 'invoiceAgent',
        action: 'EXTRACT_DATA',
        entityType: 'Invoice',
        entityId: inv1._id.toString(),
        decision: 'approved',
        confidence: 0.98,
        reasoning: 'OCR extraction verified vendor Amazon Web Services Inc with 98% confidence.',
        createdAt: new Date(now.getTime() - 2 * 86400000)
      },
      {
        companyId: acmeCorp._id,
        agent: 'invoiceAgent',
        action: 'VALIDATE_PO',
        entityType: 'Invoice',
        entityId: inv1._id.toString(),
        decision: 'approved',
        confidence: 0.99,
        reasoning: '3-way match confirmed with PO-9921 without price discrepancy.',
        createdAt: new Date(now.getTime() - 2 * 86400000)
      },
      {
        companyId: acmeCorp._id,
        agent: 'fraudAgent',
        action: 'FLAG',
        entityType: 'Invoice',
        entityId: inv5._id.toString(),
        decision: 'flagged',
        confidence: 0.95,
        reasoning: 'Isolation Forest flagged typosquatting vendor name (Micr0s0ft) and structuring amount ₹4,950.',
        createdAt: new Date(now.getTime() - 25 * 86400000)
      },
      {
        companyId: acmeCorp._id,
        agent: 'bankReconAgent',
        action: 'TIER1_MATCH',
        entityType: 'BankTransaction',
        entityId: bank1._id.toString(),
        decision: 'approved',
        confidence: 0.98,
        reasoning: 'Reconciliation Agent matched ACH bank debit ₹14,250.00 to AWS Cloud invoice.',
        createdAt: new Date(now.getTime() - 1 * 86400000)
      },
      {
        companyId: acmeCorp._id,
        agent: 'paymentAgent',
        action: 'FOLLOWUP_SENT',
        entityType: 'Payment',
        entityId: pay2._id.toString(),
        decision: 'info',
        confidence: 0.94,
        reasoning: 'Automated polite reminder dispatched for overdue invoice to Apex Logistics.',
        createdAt: new Date(now.getTime() - 2 * 86400000)
      },
      {
        companyId: acmeCorp._id,
        agent: 'reportingAgent',
        action: 'REPORT_GENERATED',
        entityType: 'Report',
        decision: 'approved',
        confidence: 0.99,
        reasoning: 'Autonomous financial rollup synthesized with 100% data integrity.',
        createdAt: new Date(now.getTime() - 1 * 86400000)
      }
    ];
    await AuditLog.insertMany(logs);

    // 17. REPORT
    console.log(`[${label}] Seeding Report...`);
    await Report.create({
      companyId: acmeCorp._id,
      period: {
        startDate: new Date(now.getTime() - 90 * 86400000),
        endDate: now,
        label: 'Q3 2026'
      },
      status: 'published',
      aiSummary: 'Autonomous review of AP workflows indicates high operational health. 92% of invoices cleared without human intervention. Reconciliation match rate is at 96.4%. One anomalous vendor (Micr0s0ft) was safely blocked by fraud controls.',
      isReliable: true,
      metrics: {
        invoices: {
          count: 5,
          totalAmount: 100900.00,
          approvedAmount: 53200.00,
          pendingCount: 2
        },
        expenses: {
          count: 4,
          totalAmount: 36550.00,
          categories: [
            { category: 'Travel & Accommodation', amount: 12500.00 },
            { category: 'Meals & Entertainment', amount: 3800.00 },
            { category: 'Software Subscriptions', amount: 1850.00 },
            { category: 'Office Supplies', amount: 18400.00 }
          ]
        },
        bankRecon: {
          count: 5,
          matchedCount: 3,
          unmatchedCount: 1,
          matchRate: 96.4
        },
        payments: {
          count: 4,
          totalAmount: 69100.00,
          overdueCount: 1,
          disputedCount: 1
        }
      },
      inconsistencies: []
    });

    console.log(`✅ [${label}] Successfully seeded!`);
  } catch (err) {
    console.error(`[${label}] Seeding failed:`, err.message);
    throw err;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

async function main() {
  const localMongo = process.env.SEED_MONGO_URI;
  const atlasMongo = process.env.ATLAS_MONGO_URI;
  const includeAtlas = process.argv.includes('--include-atlas');

  if (!localMongo) {
    throw new Error('SEED_MONGO_URI is required. Set it to the intended database before running this destructive seed script.');
  }
  if (includeAtlas && !atlasMongo) {
    throw new Error('--include-atlas requires ATLAS_MONGO_URI to be configured.');
  }

  // Seed only the configured local target by default. Atlas is opt-in because
  // seedDatabase clears collections before inserting demo records.
  await seedDatabase(localMongo, 'Local MongoDB');

  if (includeAtlas && atlasMongo) {
    await seedDatabase(atlasMongo, 'Atlas Cloud');
  } else if (atlasMongo) {
    console.log('\nAtlas seeding skipped. Pass --include-atlas to explicitly seed the configured Atlas database.');
  }

  console.log('\n======================================================');
  console.log(' SEEDING COMPLETE FOR SELECTED DATABASE TARGETS!');
  console.log('======================================================\n');
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exitCode = 1;
});
