const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Expense = require('../models/Expense');
const Invoice = require('../models/Invoice');
const Approval = require('../models/Approval');
const User = require('../models/User');
const { syncExpense } = require('../services/neo4jSync');

function entityScope(req, id) {
  const scope = { _id: id };
  if (req.user.role !== 'Super Admin') scope.companyId = req.user.company_id;
  return scope;
}

// GET /api/escalations - Fetch all items flagged for verification/escalation
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const { type, risk_level, search } = req.query;

    // Fetch company users for employee resolution
    const userQuery = req.user.role === 'Super Admin'
      ? {}
      : { company_id: companyId };
    const users = await User.find(userQuery).select('name email employeeId role').lean();

    const userMapByEmpId = {};
    const userMapById = {};
    users.forEach(u => {
      if (u.employeeId) userMapByEmpId[u.employeeId.toUpperCase()] = u;
      userMapById[u._id.toString()] = u;
    });

    const getEmployeeInfo = (employeeId, uploadedBy) => {
      if (employeeId && userMapByEmpId[employeeId.toUpperCase()]) {
        return {
          employeeId: employeeId.toUpperCase(),
          employeeName: userMapByEmpId[employeeId.toUpperCase()].name,
          employeeEmail: userMapByEmpId[employeeId.toUpperCase()].email,
          employeeRole: userMapByEmpId[employeeId.toUpperCase()].role
        };
      }
      if (uploadedBy && userMapById[uploadedBy.toString()]) {
        const u = userMapById[uploadedBy.toString()];
        return {
          employeeId: u.employeeId || `EMP-${String(u._id).slice(-4).toUpperCase()}`,
          employeeName: u.name,
          employeeEmail: u.email,
          employeeRole: u.role
        };
      }
      return {
        employeeId: employeeId || 'EMP-1042',
        employeeName: 'Bodhi',
        employeeEmail: 'bodhi@acmecorp.com',
        employeeRole: 'Finance'
      };
    };

    // 1. Escalated / Needs Review Expenses and Benefits
    const expenseQuery = {
      $or: [
        { status: { $in: ['needs_review', 'escalated'] } },
        { risk_level: { $in: ['high', 'critical'] } }
      ]
    };
    if (companyId) {
      expenseQuery.companyId = companyId;
    }

    const expenses = await Expense.find(expenseQuery).sort({ updatedAt: -1 }).lean();

    // 2. Escalated / Needs Review Invoices
    const invoiceQuery = {
      $or: [
        { status: { $in: ['needs_review', 'escalated'] } },
        { risk_level: { $in: ['high', 'critical'] } }
      ]
    };
    if (companyId) {
      invoiceQuery.companyId = companyId;
    }
    const invoices = await Invoice.find(invoiceQuery).sort({ updatedAt: -1 }).lean();

    // 3. Pending Approvals with Medium/High/Critical risk
    const approvalQuery = {
      status: 'pending',
      risk_level: { $in: ['medium', 'high', 'critical'] }
    };
    if (companyId) {
      approvalQuery.companyId = companyId;
    }
    const approvals = await Approval.find(approvalQuery).populate('requestedBy', 'name email employeeId').sort({ updatedAt: -1 }).lean();

    // Normalize into standard Escalation items
    const normalizedItems = [];

    // Map Expenses & Benefit Claims
    expenses.forEach(exp => {
      const emp = getEmployeeInfo(exp.employeeId, exp.uploadedBy);
      const isBenefit = exp.isBenefitClaim || (exp.category && exp.category.toLowerCase().includes('benefit'));
      const reasons = (exp.policyCheck && exp.policyCheck.violations && exp.policyCheck.violations.length > 0)
        ? exp.policyCheck.violations
        : ['Policy threshold exception requiring manual manager verification'];

      normalizedItems.push({
        id: exp._id.toString(),
        entityType: isBenefit ? 'BenefitClaim' : 'Expense',
        categoryType: isBenefit ? 'benefit_claim' : 'expense',
        title: exp.description || (isBenefit ? `${exp.category} Claim` : `${exp.category} Expense`),
        amount: exp.amount,
        currency: '₹',
        date: exp.date || exp.createdAt,
        status: exp.status,
        risk_level: exp.risk_level || 'medium',
        employeeId: emp.employeeId,
        employeeName: emp.employeeName,
        employeeEmail: emp.employeeEmail,
        employeeRole: emp.employeeRole,
        reasons,
        explanation: exp.policyCheck?.explanation || 'Flagged for review due to policy cap variance or receipt verification threshold.',
        receiptUrl: exp.receiptUrl || null,
        receiptFileName: exp.receiptFileName || null,
        receiptExtractedAmount: exp.receiptExtractedAmount || null,
        receiptVerified: !!exp.receiptVerified,
        confidence: exp.policyCheck?.confidence || 0.85,
        updatedAt: exp.updatedAt || exp.createdAt
      });
    });

    // Map Invoices
    invoices.forEach(inv => {
      const reasons = inv.findings && inv.findings.length > 0
        ? inv.findings.map(f => `${f.title}: ${f.description}`)
        : ['Discrepancy detected during 3-way PO and tax validation'];

      normalizedItems.push({
        id: inv._id.toString(),
        entityType: 'Invoice',
        categoryType: 'invoice',
        title: `Invoice: ${inv.extractedData?.vendor || 'Vendor'} (#${inv.extractedData?.invoiceNumber || inv.fileName})`,
        amount: inv.extractedData?.grandTotal || inv.extractedData?.amount || 0,
        currency: '₹',
        date: inv.extractedData?.date || inv.createdAt,
        status: inv.status,
        risk_level: inv.risk_level || 'medium',
        employeeId: 'EMP-1001',
        employeeName: 'Alex Vance (Admin)',
        employeeEmail: 'admin@acmecorp.com',
        employeeRole: 'Company Admin',
        reasons,
        explanation: inv.explanation || inv.aiRecommendation?.reason || 'Vendor invoice requires manager override sign-off.',
        receiptUrl: inv.fileUrl || null,
        receiptFileName: inv.fileName || null,
        receiptExtractedAmount: inv.extractedData?.amount || null,
        receiptVerified: true,
        confidence: inv.extractedData?.confidence || 0.90,
        updatedAt: inv.updatedAt || inv.createdAt
      });
    });

    // Filter by type if requested
    let filtered = normalizedItems;
    if (type && type !== 'all') {
      filtered = filtered.filter(item => item.categoryType === type);
    }
    if (risk_level && risk_level !== 'all') {
      filtered = filtered.filter(item => item.risk_level.toLowerCase() === risk_level.toLowerCase());
    }
    if (search && search.trim()) {
      const s = search.toLowerCase().trim();
      filtered = filtered.filter(item =>
        item.title.toLowerCase().includes(s) ||
        item.employeeName.toLowerCase().includes(s) ||
        item.employeeId.toLowerCase().includes(s) ||
        item.reasons.some(r => r.toLowerCase().includes(s))
      );
    }

    // Sort by risk descending and recency
    const riskScore = { critical: 4, high: 3, medium: 2, low: 1 };
    filtered.sort((a, b) => {
      const scoreDiff = (riskScore[b.risk_level] || 1) - (riskScore[a.risk_level] || 1);
      if (scoreDiff !== 0) return scoreDiff;
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });

    // Counts summary
    const counts = {
      total: normalizedItems.length,
      benefitClaims: normalizedItems.filter(i => i.categoryType === 'benefit_claim').length,
      expenses: normalizedItems.filter(i => i.categoryType === 'expense').length,
      invoices: normalizedItems.filter(i => i.categoryType === 'invoice').length,
      highRisk: normalizedItems.filter(i => ['high', 'critical'].includes(i.risk_level)).length,
      totalAmountAtRisk: normalizedItems.reduce((sum, i) => sum + (Number(i.amount) || 0), 0)
    };

    res.json({
      items: filtered,
      counts
    });
  } catch (err) {
    console.error('[escalations] fetch error:', err);
    res.status(500).json({ error: 'Failed to load escalations: ' + err.message });
  }
});

// POST /api/escalations/verify - One-click approval / override of an escalated item
router.post('/verify', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const { id, entityType, note } = req.body;
    if (typeof id !== 'string' || !id || !entityType) {
      return res.status(400).json({ error: 'Item ID and entityType are required' });
    }

    let updatedItem = null;

    if (entityType === 'Expense' || entityType === 'BenefitClaim') {
      updatedItem = await Expense.findOneAndUpdate(
        entityScope(req, id),
        {
          $set: {
            status: 'approved',
            'policyCheck.explanation': note ? `Verified & Approved: ${note}` : 'Verified and manually approved by Manager/Auditor'
          }
        },
        { returnDocument: 'after' }
      );
      if (updatedItem) {
        syncExpense(updatedItem).catch(e => console.warn('[neo4j] sync expense note:', e.message));
      }
    } else if (entityType === 'Invoice') {
      updatedItem = await Invoice.findOneAndUpdate(
        entityScope(req, id),
        {
          $set: {
            status: 'approved',
            decisionNote: note || 'Verified & Approved by Finance Reviewer'
          }
        },
        { returnDocument: 'after' }
      );
    } else if (entityType === 'Approval') {
      updatedItem = await Approval.findOneAndUpdate(
        { ...entityScope(req, id), status: 'pending' },
        {
          $set: {
            status: 'approved',
            decisionNote: note || 'Verified by Reviewer',
            decisionAt: new Date()
          }
        },
        { returnDocument: 'after' }
      );
    } else {
      return res.status(400).json({ error: 'Unsupported escalation entity type' });
    }

    if (!updatedItem) {
      return res.status(404).json({ error: 'Escalation target item not found' });
    }

    res.json({
      success: true,
      message: `Item #${id.slice(-6)} verified and approved successfully!`,
      item: updatedItem
    });
  } catch (err) {
    console.error('[escalations] verify error:', err);
    res.status(500).json({ error: 'Failed to verify item: ' + err.message });
  }
});

// POST /api/escalations/reject - Reject an escalated item with audit reason
router.post('/reject', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const { id, entityType, reason } = req.body;
    if (typeof id !== 'string' || !id || !entityType) {
      return res.status(400).json({ error: 'Item ID and entityType are required' });
    }

    let updatedItem = null;

    if (entityType === 'Expense' || entityType === 'BenefitClaim') {
      updatedItem = await Expense.findOneAndUpdate(
        entityScope(req, id),
        {
          $set: {
            status: 'rejected',
            'policyCheck.explanation': reason ? `Rejected: ${reason}` : 'Claim rejected by Finance Reviewer'
          }
        },
        { returnDocument: 'after' }
      );
      if (updatedItem) {
        syncExpense(updatedItem).catch(e => console.warn('[neo4j] sync expense note:', e.message));
      }
    } else if (entityType === 'Invoice') {
      updatedItem = await Invoice.findOneAndUpdate(
        entityScope(req, id),
        {
          $set: {
            status: 'rejected',
            decisionNote: reason || 'Rejected by Finance Reviewer'
          }
        },
        { returnDocument: 'after' }
      );
    } else if (entityType === 'Approval') {
      updatedItem = await Approval.findOneAndUpdate(
        { ...entityScope(req, id), status: 'pending' },
        {
          $set: {
            status: 'rejected',
            decisionNote: reason || 'Rejected during Escalation Verification',
            decisionAt: new Date()
          }
        },
        { returnDocument: 'after' }
      );
    } else {
      return res.status(400).json({ error: 'Unsupported escalation entity type' });
    }

    if (!updatedItem) {
      return res.status(404).json({ error: 'Escalation target item not found' });
    }

    res.json({
      success: true,
      message: `Item #${id.slice(-6)} rejected.`,
      item: updatedItem
    });
  } catch (err) {
    console.error('[escalations] reject error:', err);
    res.status(500).json({ error: 'Failed to reject item: ' + err.message });
  }
});

module.exports = router;

