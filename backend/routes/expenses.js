const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Expense = require('../models/Expense');
const { syncExpense } = require('../services/neo4jSync');
const User = require('../models/User');

// GET: Benefits plans and rules available for employee expenses
router.get('/benefits-plans', authenticateToken, async (req, res) => {
  try {
    const Policy = require('../models/Policy');
    const companyId = req.user.company_id;
    const plans = await Policy.find({ companyId })
      .sort({ isBenefitPlan: -1, createdAt: -1 });

    const formattedPlans = plans.map(p => {
      const pObj = p.toObject ? p.toObject() : p;
      if (!pObj.benefitDetails || !pObj.benefitDetails.allowance) {
        pObj.benefitDetails = {
          planCode: pObj.benefitDetails?.planCode || `RULE-${(pObj.category || 'EXP').slice(0, 4).toUpperCase()}`,
          allowance: pObj.benefitDetails?.allowance || 25000,
          frequency: pObj.benefitDetails?.frequency || 'Annual',
          coverage: pObj.benefitDetails?.coverage || pObj.content,
          eligibility: pObj.benefitDetails?.eligibility || 'All active company employees',
          claimProcess: pObj.benefitDetails?.claimProcess || 'Submit expense claim corresponding to this policy rule.'
        };
      }
      return pObj;
    });

    res.json(formattedPlans);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch benefits plans' });
  }
});

// POST: Submit a new expense
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { category, amount, date, receiptUrl } = req.body;

    // STRICT ISOLATION: The expense is strictly bound to the uploader's company
    const companyId = req.user.company_id;
    
    const uploader = await User.findOne({ email: req.user.sub });
    if (!uploader) return res.status(404).json({ error: 'User not found' });

    // Fetch active company policies only (paused and stopped policies are ignored by AI)
    const Policy = require('../models/Policy');
    const policies = await Policy.find({ 
      companyId,
      status: 'active'
    });
    const policyStrings = policies.map(p => `${p.name}: ${p.content}`);

    // Call Python ML Service
    let aiResult = { violations: [], risk_level: 'low', confidence: 0.95, status: 'approved' };
    
    try {
      const fetch = (await import('node-fetch')).default;
      const aiRes = await fetch(`${process.env.ML_ENGINE_URL || 'http://127.0.0.1:8001'}/api/analyze/policy/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(1500),
        body: JSON.stringify({
          category,
          amount: parseFloat(amount),
          policies: policyStrings
        })
      });
      
      if (aiRes.ok) {
        aiResult = await aiRes.json();
      } else {
        console.error("AI service error:", await aiRes.text());
        // Fallback to basic rule
        if (amount > 10000) aiResult.violations.push("Amount exceeds 10,000 limit (fallback)");
      }
    } catch (aiErr) {
      console.error("Could not connect to AI Engine. Using fallback.", aiErr.message);
      if (amount > 10000) aiResult.violations.push("Amount exceeds 10,000 limit (fallback)");
    }

    const empId = uploader.employeeId || `EMP-${String(uploader._id).slice(-4).toUpperCase()}`;

    const newExpense = new Expense({
      companyId: companyId,
      uploadedBy: uploader._id,
      employeeId: empId,
      category,
      amount,
      date,
      receiptUrl,
      status: aiResult.violations.length > 0 ? 'needs_review' : 'approved',
      risk_level: aiResult.risk_level,
      policyCheck: {
        violations: aiResult.violations,
        confidence: aiResult.confidence,
        explanation: aiResult.explanation
      }
    });

    await newExpense.save();
    syncExpense(newExpense).catch(e => console.warn('[neo4j] sync expense note:', e.message));

    // Kick off the Expense Management Agent asynchronously after saving
    // (does not block the HTTP response — agent will update status in background)
    setImmediate(async () => {
      try {
        const { runExpenseAgent } = require('../agents/expenseAgent/index');
        await runExpenseAgent(newExpense._id.toString(), { triggeredBy: null });
      } catch (agentErr) {
        console.error('[expenses] Expense Agent error (non-fatal):', agentErr.message);
      }
    });

    res.status(201).json({ message: 'Expense submitted successfully', expense: newExpense });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to submit expense' });
  }
});

// GET: List all expenses for the user's company ONLY
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const { employeeId } = req.query;
    
    // STRICT ISOLATION: Query filters by req.user.company_id
    const expenses = await Expense.find({ companyId: companyId })
      .populate('uploadedBy', 'name email employeeId')
      .sort({ createdAt: -1 });
      
    // Map to the format the frontend expects with employeeId tracking
    let formattedExpenses = expenses.map(exp => {
      const emp = exp.uploadedBy;
      const empId = exp.employeeId || emp?.employeeId || (emp ? `EMP-${String(emp._id || exp.uploadedBy).slice(-4).toUpperCase()}` : 'EMP-1001');
      const empName = emp?.name || (typeof exp.uploadedBy === 'string' ? 'Acme Employee' : 'Unknown');

      return {
        id: exp._id,
        employee: empName,
        employeeId: empId,
        category: exp.category,
        amount: `₹${Number(exp.amount || 0).toFixed(2)}`,
        rawAmount: exp.amount,
        date: new Date(exp.date).toLocaleDateString(),
        status: (exp.status || 'pending').charAt(0).toUpperCase() + (exp.status || 'pending').slice(1).replace('_', ' ')
      };
    });

    if (employeeId && employeeId.trim()) {
      const filterId = employeeId.trim().toLowerCase();
      formattedExpenses = formattedExpenses.filter(e => 
        (e.employeeId && e.employeeId.toLowerCase().includes(filterId)) ||
        (e.employee && e.employee.toLowerCase().includes(filterId))
      );
    }

    res.json(formattedExpenses);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch expenses' });
  }
});

// GET: Fetch a single expense by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const expense = await Expense.findOne({ _id: req.params.id, companyId: req.user.company_id })
      .populate('uploadedBy', 'name email employeeId');
    
    if (!expense) return res.status(404).json({ error: 'Expense not found' });
    const expenseObj = expense.toObject();
    if (!expenseObj.employeeId) {
      expenseObj.employeeId = expense.uploadedBy?.employeeId || (expense.uploadedBy ? `EMP-${String(expense.uploadedBy._id || expense.uploadedBy).slice(-4).toUpperCase()}` : 'EMP-1001');
    }
    res.json(expenseObj);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch expense' });
  }
});

// PUT: Approve an expense
router.put('/:id/approve', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const expense = await Expense.findOneAndUpdate(
      { _id: req.params.id, companyId: req.user.company_id },
      { status: 'approved' },
      { returnDocument: 'after' }
    );
    if (!expense) return res.status(404).json({ error: 'Expense not found' });
    syncExpense(expense).catch(e => console.warn('[neo4j] sync expense note:', e.message));
    res.json({ message: 'Expense approved', expense });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to approve expense' });
  }
});

// PUT: Reject an expense
router.put('/:id/reject', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const expense = await Expense.findOneAndUpdate(
      { _id: req.params.id, companyId: req.user.company_id },
      { status: 'rejected' },
      { returnDocument: 'after' }
    );
    if (!expense) return res.status(404).json({ error: 'Expense not found' });
    syncExpense(expense).catch(e => console.warn('[neo4j] sync expense note:', e.message));
    res.json({ message: 'Expense rejected', expense });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to reject expense' });
  }
});

module.exports = router;
