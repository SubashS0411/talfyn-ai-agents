const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const Company = require('../models/Company');
const User = require('../models/User');
const Invoice = require('../models/Invoice');
const Expense = require('../models/Expense');
const authenticateToken = require('../middleware/auth');

// Create a new company + admin user
router.post('/companies', async (req, res) => {
  try {
    const { companyName, maxEmployees, adminName, adminEmail, adminPhone, adminPassword } = req.body;
    
    // Check if email exists
    const existingUser = await User.findOne({ email: adminEmail });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already in use' });
    }

    // Generate formatted Company ID (e.g., CMP001)
    const companyCount = await Company.countDocuments();
    const newCompanyIdString = `CMP${(companyCount + 1).toString().padStart(3, '0')}`;

    const company = new Company({
      name: companyName,
      companyIdString: newCompanyIdString,
      max_employees: parseInt(maxEmployees, 10)
    });
    await company.save();

    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    
    const adminUser = new User({
      email: adminEmail,
      name: adminName,
      phone: adminPhone,
      password_hash: hashedPassword,
      role: 'Company Admin',
      company_id: company._id
    });
    await adminUser.save();

    res.status(201).json({ message: 'Company and Admin created successfully', company });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List companies
router.get('/companies', async (req, res) => {
  try {
    const companies = await Company.find();
    res.json(companies);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get detailed info for a single company
router.get('/companies/:id', async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ error: 'Company not found' });
    
    const users = await User.find({ company_id: company._id }).select('-password_hash');
    const invoiceCount = await Invoice.countDocuments({ companyId: company._id });
    const expenseCount = await Expense.countDocuments({ companyId: company._id });
    
    res.json({
      company,
      users,
      stats: {
        totalUsers: users.length,
        invoicesProcessed: invoiceCount,
        expensesProcessed: expenseCount
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Toggle suspend status of a company
router.put('/companies/:id/suspend', async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ error: 'Company not found' });
    
    company.status = company.status === 'suspended' ? 'active' : 'suspended';
    await company.save();
    
    res.json({ message: `Company ${company.status}`, company });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List all users across all companies
router.get('/users', async (req, res) => {
  try {
    const users = await User.find().select('-password_hash');
    // Map with company info manually or we can fetch companies and map
    const companies = await Company.find();
    const companyMap = {};
    companies.forEach(c => companyMap[c._id.toString()] = c.name);

    const formattedUsers = users.map(u => ({
      ...u._doc,
      companyName: u.company_id ? companyMap[u.company_id] : 'No Company'
    }));

    res.json(formattedUsers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Toggle suspend status of a user
router.put('/users/:id/suspend', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    
    user.status = user.status === 'suspended' ? 'active' : 'suspended';
    await user.save();
    
    res.json({ message: `User ${user.status}`, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Change user role
router.put('/users/:id/role', async (req, res) => {
  try {
    const { role } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    
    user.role = role;
    await user.save();
    
    res.json({ message: 'User role updated', user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get AI Activity Logs
router.get('/ai-activity', async (req, res) => {
  try {
    const invoices = await Invoice.find({ 'extractedData': { $exists: true } })
      .populate('companyId', 'name')
      .sort({ createdAt: -1 })
      .limit(50);
      
    const expenses = await Expense.find({ 'policyCheck': { $exists: true } })
      .populate('companyId', 'name')
      .sort({ createdAt: -1 })
      .limit(50);

    const activity = [];
    
    invoices.forEach(inv => {
      activity.push({
        id: inv._id,
        type: 'Invoice Extraction',
        company: inv.companyId ? inv.companyId.name : 'Unknown',
        date: inv.createdAt,
        status: inv.status,
        confidence: inv.extractedData?.confidence || 0,
        details: `Vendor: ${inv.extractedData?.vendorName || 'Unknown'}, Amount: ₹${inv.extractedData?.totalAmount || 0}`
      });
    });

    expenses.forEach(exp => {
      activity.push({
        id: exp._id,
        type: 'Expense Policy Check',
        company: exp.companyId ? exp.companyId.name : 'Unknown',
        date: exp.createdAt,
        status: exp.status,
        confidence: exp.policyCheck?.confidence || 0,
        details: `Violations: ${exp.policyCheck?.violations?.length || 0}, Risk: ${exp.risk_level || 'low'}`
      });
    });

    // Sort combined activity by date descending
    activity.sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json(activity);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin Dashboard Stats
router.get('/dashboard/stats', async (req, res) => {
  try {
    const totalCompanies = await Company.countDocuments();
    const totalUsers = await User.countDocuments();
    const totalInvoices = await Invoice.countDocuments();
    const totalExpenses = await Expense.countDocuments();
    
    res.json({
      revenue: 125000,
      activeCompanies: totalCompanies,
      totalUsers: totalUsers,
      documentsProcessed: totalInvoices + totalExpenses,
      systemAlerts: 2
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin Agents
router.get('/agents', (req, res) => {
  res.json([
    { id: '1', name: 'Invoice OCR Agent', status: 'Healthy', version: 'v2.1', tasksProcessed: 1405 },
    { id: '2', name: 'Policy NLP Classifier', status: 'Healthy', version: 'v1.4', tasksProcessed: 890 },
    { id: '3', name: 'Fraud Anomaly Detector', status: 'Warning', version: 'v1.1', tasksProcessed: 204 },
    { id: '4', name: 'Bank Reconciliation Matcher', status: 'Healthy', version: 'v3.0', tasksProcessed: 560 }
  ]);
});

// Admin Knowledge
router.get('/knowledge', (req, res) => {
  res.json([
    { id: '1', topic: 'Global Expense Policies', articles: 12, lastUpdated: new Date().toISOString() },
    { id: '2', topic: 'Tax Compliance Rules', articles: 8, lastUpdated: new Date().toISOString() },
    { id: '3', topic: 'Fraud Detection Patterns', articles: 24, lastUpdated: new Date().toISOString() }
  ]);
});

// Admin Integrations
router.get('/integrations', (req, res) => {
  res.json([
    { id: '1', name: 'QuickBooks Online', status: 'Active', companiesUsing: 45 },
    { id: '2', name: 'Xero Accounting', status: 'Active', companiesUsing: 32 },
    { id: '3', name: 'Slack Notifications', status: 'Active', companiesUsing: 120 },
    { id: '4', name: 'SAP ERP', status: 'Beta', companiesUsing: 5 }
  ]);
});

// Admin Plans
router.get('/plans', (req, res) => {
  res.json([
    { id: '1', name: 'Starter', price: 49, subscribers: 120, features: ['100 Invoices', 'Basic AI'] },
    { id: '2', name: 'Professional', price: 199, subscribers: 85, features: ['Unlimited Invoices', 'Advanced NLP', 'Fraud Detection'] },
    { id: '3', name: 'Enterprise', price: 999, subscribers: 12, features: ['Custom Models', 'Dedicated Support', 'On-Premise'] }
  ]);
});

// Admin System Health
router.get('/system-health', (req, res) => {
  res.json({
    status: 'Operational',
    uptime: '99.98%',
    serverLoad: '42%',
    memoryUsage: '3.2 GB / 8.0 GB',
    databaseLatency: '14ms',
    activeConnections: 342
  });
});

// Admin Audit Logs
router.get('/audit-logs', (req, res) => {
  res.json([
    { id: '1', admin: 'Super Admin', action: 'Created Company Acme Corp', date: new Date().toISOString() },
    { id: '2', admin: 'System', action: 'Deployed new SVM Policy Model', date: new Date(Date.now() - 3600000).toISOString() },
    { id: '3', admin: 'Super Admin', action: 'Suspended user xyz@test.com', date: new Date(Date.now() - 86400000).toISOString() }
  ]);
});

// Admin Support Tickets
router.get('/support', (req, res) => {
  res.json([
    { id: 'TKT-101', company: 'Acme Corp', subject: 'Invoice extraction failing on blurry PDF', status: 'Open', priority: 'High' },
    { id: 'TKT-102', company: 'TechStart', subject: 'How to add custom ML rules?', status: 'Resolved', priority: 'Medium' }
  ]);
});

// Admin Settings
router.get('/settings', (req, res) => {
  res.json({
    maintenanceMode: false,
    globalAlert: '',
    maxUploadSizeMB: 10,
    aiConfidenceThreshold: 0.85
  });
});

module.exports = router;
