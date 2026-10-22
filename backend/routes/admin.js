const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const os = require('os');
const mongoose = require('mongoose');
const Company = require('../models/Company');
const User = require('../models/User');
const Invoice = require('../models/Invoice');
const Expense = require('../models/Expense');
const AuditLog = require('../models/AuditLog');
const AdminKnowledge = require('../models/AdminKnowledge');
const AdminIntegration = require('../models/AdminIntegration');
const Plan = require('../models/Plan');
const SupportTicket = require('../models/SupportTicket');
const PlatformSetting = require('../models/PlatformSetting');
const authenticateToken = require('../middleware/auth');

// Require Super Admin role for all admin routes
const requireSuperAdmin = (req, res, next) => {
  if (req.user.role !== 'Super Admin') {
    return res.status(403).json({ error: 'Access denied. Super Admin role required.' });
  }
  next();
};

// Apply authentication + role check to all routes in this file
router.use(authenticateToken, requireSuperAdmin);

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

// Invite / Create user
router.post('/users', async (req, res) => {
  try {
    const { name, email, role, company_id, password } = req.body;
    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required' });
    }
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }
    const defaultPassword = password || 'WelcomeTalfyn2026!';
    const hashedPassword = await bcrypt.hash(defaultPassword, 10);
    const newUser = new User({
      name,
      email,
      role: role || 'Employee',
      company_id: company_id || null,
      password_hash: hashedPassword
    });
    await newUser.save();
    res.status(201).json({ message: 'User created successfully', user: newUser });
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
        risk_level: inv.risk_level || 'low',
        recommendation: inv.aiRecommendation?.action || 'Approved for Payment',
        recommendationReason: inv.aiRecommendation?.reason || 'Document validation matched expected parameters.',
        findings: inv.findings || [{ title: 'OCR Extraction', description: 'Extracted vendor, total amount, and line items.', severity: 'info' }],
        details: `Vendor: ${inv.extractedData?.vendor || inv.extractedData?.vendorName || 'Unknown'}, Amount: ₹${inv.extractedData?.amount || inv.extractedData?.totalAmount || 0}`
      });
    });

    expenses.forEach(exp => {
      activity.push({
        id: exp._id,
        type: 'Expense Policy Check',
        company: exp.companyId ? exp.companyId.name : 'Unknown',
        date: exp.createdAt,
        status: exp.status,
        confidence: exp.policyCheck?.confidence || 0.95,
        risk_level: exp.risk_level || 'low',
        recommendation: exp.status === 'approved' ? 'Auto-Approve Expense' : 'Escalate to Manager',
        recommendationReason: (exp.policyCheck?.violations && exp.policyCheck.violations.length > 0)
          ? `Violations detected: ${exp.policyCheck.violations.join(', ')}`
          : 'Expense within standard company policy limits.',
        findings: (exp.policyCheck?.violations || []).map(v => ({ title: 'Policy Violation', description: v, severity: 'warning' })),
        details: `Category: ${exp.category || 'General'}, Amount: ₹${exp.amount || 0}`
      });
    });

    // Sort combined activity by date descending
    activity.sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json(activity);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin Dashboard Stats — all live data from database
router.get('/dashboard/stats', async (req, res) => {
  try {
    const totalCompanies = await Company.countDocuments();
    const totalUsers = await User.countDocuments();
    const totalInvoices = await Invoice.countDocuments();
    const totalExpenses = await Expense.countDocuments();

    // Calculate real revenue from approved invoices across all companies
    const approvedInvoices = await Invoice.find({ status: 'approved' });
    const totalRevenue = approvedInvoices.reduce((sum, inv) => sum + (inv.extractedData?.amount || 0), 0);

    // Count real system alerts: high-risk items + processing errors
    const highRiskInvoices = await Invoice.countDocuments({ risk_level: 'high' });
    const highRiskExpenses = await Expense.countDocuments({ risk_level: 'high' });
    const systemAlerts = highRiskInvoices + highRiskExpenses;

    res.json({
      revenue: Math.round(totalRevenue),
      activeCompanies: totalCompanies,
      totalUsers: totalUsers,
      documentsProcessed: totalInvoices + totalExpenses,
      systemAlerts
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin Agents — live agent health from AuditLog
router.get('/agents', async (req, res) => {
  try {
    const agentDefinitions = [
      { key: 'invoiceAgent', name: 'Invoice OCR Agent' },
      { key: 'expenseAgent', name: 'Policy NLP Classifier' },
      { key: 'fraudAgent', name: 'Fraud Anomaly Detector' },
      { key: 'bankReconAgent', name: 'Bank Reconciliation Matcher' },
      { key: 'paymentAgent', name: 'Payment Follow-up Agent' },
      { key: 'reportingAgent', name: 'Financial Reporting Agent' }
    ];

    const agents = [];
    for (const def of agentDefinitions) {
      const tasksProcessed = await AuditLog.countDocuments({ agent: def.key });
      const latestError = await AuditLog.findOne({ agent: def.key, decision: 'error' }).sort({ createdAt: -1 });
      const lastActivity = await AuditLog.findOne({ agent: def.key }).sort({ createdAt: -1 });

      // An agent is "Warning" if its most recent entry was an error, or "Idle" if never ran
      let status = 'Healthy';
      if (!lastActivity) {
        status = 'Idle';
      } else if (latestError && lastActivity && latestError._id.equals(lastActivity._id)) {
        status = 'Warning';
      }

      agents.push({
        id: def.key,
        name: def.name,
        status,
        version: 'v1.0',
        tasksProcessed
      });
    }

    res.json(agents);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin Knowledge Base Data — persisted in MongoDB
router.get('/knowledge', async (req, res) => {
  try {
    const items = await AdminKnowledge.find().sort({ updatedAt: -1 });
    const formatted = items.map(item => ({
      id: item._id,
      topic: item.topic,
      articles: item.articles,
      lastUpdated: item.updatedAt.toISOString(),
      description: item.description
    }));
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/knowledge', async (req, res) => {
  try {
    const { topic, description, articles } = req.body;
    if (!topic) return res.status(400).json({ error: 'Topic is required' });
    const newItem = new AdminKnowledge({
      topic,
      description: description || 'Platform-level compliance document',
      articles: parseInt(articles, 10) || 1
    });
    await newItem.save();
    res.status(201).json({
      message: 'Knowledge rule uploaded successfully',
      item: {
        id: newItem._id,
        topic: newItem.topic,
        articles: newItem.articles,
        lastUpdated: newItem.updatedAt.toISOString(),
        description: newItem.description
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/knowledge/:id', async (req, res) => {
  try {
    await AdminKnowledge.findByIdAndDelete(req.params.id);
    res.json({ message: 'Knowledge topic removed successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin Integrations — from database
router.get('/integrations', async (req, res) => {
  try {
    const integrations = await AdminIntegration.find().sort({ createdAt: 1 });
    const formatted = integrations.map(i => ({
      id: i._id,
      name: i.name,
      status: i.status,
      companiesUsing: i.companiesUsing
    }));
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin Plans — from database
router.get('/plans', async (req, res) => {
  try {
    const plans = await Plan.find().sort({ price: 1 });
    const formatted = plans.map(p => ({
      id: p._id,
      name: p.name,
      price: p.price,
      subscribers: p.subscribers,
      features: p.features
    }));
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin System Health — live system metrics
router.get('/system-health', async (req, res) => {
  try {
    // Calculate real system metrics
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const memUsageStr = `${(usedMem / 1024 / 1024 / 1024).toFixed(1)} GB / ${(totalMem / 1024 / 1024 / 1024).toFixed(1)} GB`;

    // CPU load as percentage (average of all cores)
    const cpus = os.cpus();
    let totalIdle = 0, totalTick = 0;
    cpus.forEach(cpu => {
      for (const type in cpu.times) {
        totalTick += cpu.times[type];
      }
      totalIdle += cpu.times.idle;
    });
    const cpuUsage = Math.round(100 - (100 * totalIdle / totalTick));

    // Uptime
    const uptimeSeconds = os.uptime();
    const uptimeDays = (uptimeSeconds / 86400).toFixed(1);

    // Database latency (measure a simple query)
    const dbStart = Date.now();
    await mongoose.connection.db.admin().ping();
    const dbLatency = Date.now() - dbStart;

    // Active connections from mongoose
    const serverStatus = await mongoose.connection.db.admin().serverStatus();
    const activeConnections = serverStatus.connections?.current || 0;

    res.json({
      status: 'Operational',
      uptime: `${uptimeDays} days`,
      serverLoad: `${cpuUsage}%`,
      memoryUsage: memUsageStr,
      databaseLatency: `${dbLatency}ms`,
      activeConnections
    });
  } catch (err) {
    console.error(err);
    // Fallback to OS-only metrics if DB ping fails
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    res.json({
      status: 'Degraded',
      uptime: `${(os.uptime() / 86400).toFixed(1)} days`,
      serverLoad: 'N/A',
      memoryUsage: `${(usedMem / 1024 / 1024 / 1024).toFixed(1)} GB / ${(totalMem / 1024 / 1024 / 1024).toFixed(1)} GB`,
      databaseLatency: 'N/A',
      activeConnections: 0
    });
  }
});

// Admin Audit Logs — live from AuditLog collection
router.get('/audit-logs', async (req, res) => {
  try {
    const logs = await AuditLog.find()
      .sort({ createdAt: -1 })
      .limit(100);

    const formatted = logs.map(log => ({
      id: log._id,
      admin: log.agent || 'System',
      action: `${log.action}${log.entityType ? ` (${log.entityType})` : ''}`,
      date: log.createdAt.toISOString()
    }));

    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin Support Tickets — from database
router.get('/support', async (req, res) => {
  try {
    const tickets = await SupportTicket.find().sort({ createdAt: -1 });
    const formatted = tickets.map(t => ({
      id: t.ticketId,
      company: t.company,
      subject: t.subject,
      status: t.status,
      priority: t.priority
    }));
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin Settings — from database (singleton pattern)
router.get('/settings', async (req, res) => {
  try {
    // Find or create the singleton settings document
    let settings = await PlatformSetting.findOne();
    if (!settings) {
      settings = await PlatformSetting.create({});
    }
    res.json({
      maintenanceMode: settings.maintenanceMode,
      globalAlert: settings.globalAlert,
      maxUploadSizeMB: settings.maxUploadSizeMB,
      aiConfidenceThreshold: settings.aiConfidenceThreshold
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT: Update Admin Settings
router.put('/settings', async (req, res) => {
  try {
    const { maintenanceMode, globalAlert, maxUploadSizeMB, aiConfidenceThreshold } = req.body;
    let settings = await PlatformSetting.findOne();
    if (!settings) {
      settings = new PlatformSetting();
    }
    if (maintenanceMode !== undefined) settings.maintenanceMode = maintenanceMode;
    if (globalAlert !== undefined) settings.globalAlert = globalAlert;
    if (maxUploadSizeMB !== undefined) settings.maxUploadSizeMB = maxUploadSizeMB;
    if (aiConfidenceThreshold !== undefined) settings.aiConfidenceThreshold = aiConfidenceThreshold;
    await settings.save();

    res.json({ message: 'Settings updated successfully', settings });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
