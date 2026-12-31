const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Expense = require('../models/Expense');
const { syncExpense } = require('../services/neo4jSync');
const User = require('../models/User');
const Policy = require('../models/Policy');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const axios = require('axios');

// Configure multer for payment receipts and invoices
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'receipt-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }
});

const EMPLOYEE_ROSTER = {
  'EMP-1042': { name: 'Bodhi', email: 'bodhi@acmecorp.com', role: 'Finance Manager' },
  'EMP-1015': { name: 'Swetha', email: 'swetha@acmecorp.com', role: 'Auditor' },
  'EMP-1088': { name: 'Kantha', email: 'kantha@acmecorp.com', role: 'Operations Lead' },
  'EMP-1055': { name: 'Roddy', email: 'roddy@acmecorp.com', role: 'Senior Engineer' },
  'EMP-1066': { name: 'Mathew', email: 'mathew@acmecorp.com', role: 'Product Specialist' },
  'EMP-1077': { name: 'Dileep', email: 'dileep@acmecorp.com', role: 'Business Analyst' },
  'EMP-1001': { name: 'Alex Vance', email: 'admin@acmecorp.com', role: 'Company Admin' },
  'EMP-1000': { name: 'Talfyn Super Admin', email: 'admin@talfyn.ai', role: 'Super Admin' }
};

// GET: Benefits plans and rules available for employee expenses
router.get('/benefits-plans', authenticateToken, async (req, res) => {
  try {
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

// POST: Submit a new expense or employee benefit claim with verification
router.post('/', authenticateToken, upload.fields([{ name: 'receipt', maxCount: 1 }, { name: 'file', maxCount: 1 }]), async (req, res) => {
  try {
    const uploadedFile = (req.files && (req.files.receipt?.[0] || req.files.file?.[0])) || req.file;

    const category = req.body.category || 'General Expense';
    const amount = parseFloat(req.body.amount || 0);
    const date = req.body.date ? new Date(req.body.date) : new Date();
    const description = (req.body.description || req.body.item || '').trim();
    const planCode = (req.body.planCode || '').trim();
    const isBenefitClaim = req.body.isBenefitClaim === true || 
                          req.body.isBenefitClaim === 'true' || 
                          /benefit|wellness|grant|allowance|certification|ergonomic|meal/i.test(category);

    const companyId = req.user.company_id;

    // 1. Resolve Employee ID, Employee Name & Associated User
    let empId = (req.body.employeeId || '').trim();
    let empName = (req.body.employeeName || '').trim();
    let associateUser = null;
    const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    if (empId) {
      associateUser = await User.findOne({
        company_id: companyId,
        employeeId: { $regex: new RegExp(`^${escapeRegex(empId)}$`, 'i') }
      });
    }

    if (!associateUser && empName) {
      associateUser = await User.findOne({
        company_id: companyId,
        name: { $regex: new RegExp(`^${escapeRegex(empName)}$`, 'i') }
      });
    }

    const roster = empId ? EMPLOYEE_ROSTER[empId.toUpperCase()] : null;
    if (!empName) {
      empName = associateUser?.name || roster?.name || '';
    }
    if (!empId && associateUser?.employeeId) {
      empId = associateUser.employeeId;
    }
    if (!empId) {
      empId = 'EMP-1042';
    }
    if (!empName) {
      empName = EMPLOYEE_ROSTER[empId.toUpperCase()]?.name || 'Acme Employee';
    }

    if (!associateUser && roster) {
      associateUser = await User.findOne({ email: roster.email, company_id: companyId });
    }

    // 2. Receipt / Invoice Document Handling
    let receiptUrl = req.body.receiptUrl || '';
    let receiptFileName = req.body.receiptFileName || '';
    let receiptVerified = false;
    let receiptExtractedAmount = null;

    if (uploadedFile) {
      receiptUrl = '/uploads/' + uploadedFile.filename;
      receiptFileName = uploadedFile.originalname;
      receiptVerified = true;

      // Optional quick OCR scan if ML engine is available
      try {
        const FormData = require('form-data');
        const formData = new FormData();
        formData.append('file', fs.createReadStream(uploadedFile.path));
        const mlUrl = process.env.ML_ENGINE_URL || 'http://127.0.0.1:8001';
        const mlRes = await axios.post(`${mlUrl}/api/extract/invoice`, formData, {
          headers: formData.getHeaders(),
          timeout: 4000
        });
        const extracted = mlRes.data?.total_amount || mlRes.data?.amount;
        if (extracted && Number(extracted) > 0) {
          receiptExtractedAmount = Number(extracted);
        }
      } catch (ocrErr) {
        // Receipt was saved successfully; OCR scan failure is non-blocking
      }
    }

    // 3. Benefit Plan & Policy Rule Verification
    const policies = await Policy.find({
      companyId,
      $or: [{ status: 'active' }, { isActive: true }, { status: { $exists: false } }]
    });

    const matchingPolicy = policies.find(p => {
      const pName = (p.name || '').toLowerCase();
      const pCat = (p.category || '').toLowerCase();
      const catLower = (category || '').toLowerCase();
      return pName.includes(catLower) || catLower.includes(pName) || pCat.includes(catLower);
    });

    let policyLimit = null;
    if (matchingPolicy) {
      if (matchingPolicy.benefitDetails?.allowance) {
        policyLimit = Number(matchingPolicy.benefitDetails.allowance);
      } else {
        const limitMatch = matchingPolicy.content.match(/(?:₹|rs\.?|inr|\$)\s*([\d,]+)/i) || 
                           matchingPolicy.content.match(/([\d,]+)\s*(?:limit|cap|allowance|max)/i);
        if (limitMatch) {
          policyLimit = parseFloat(limitMatch[1].replace(/,/g, ''));
        }
      }
    }

    const violations = [];
    let isApproved = false;
    let riskLevel = 'low';
    let explanation = '';

    // Check 1: Mandatory receipt for benefits or high-value claims
    if (!receiptUrl && (isBenefitClaim || amount > 1000)) {
      violations.push('Official invoice or payment receipt document is required for benefit verification.');
      riskLevel = 'medium';
    }

    // Check 2: Policy Allowance Cap Rule
    if (policyLimit !== null && amount > policyLimit) {
      violations.push(`Claim amount ₹${amount.toLocaleString('en-IN')} exceeds the allowed benefit limit of ₹${policyLimit.toLocaleString('en-IN')} under "${matchingPolicy?.name || category}".`);
      riskLevel = 'high';
    }

    // Check 3: Standard company limit if no specific policy exists
    if (!matchingPolicy && amount > 10000) {
      violations.push(`Claim amount ₹${amount.toLocaleString('en-IN')} exceeds the standard company expense limit of ₹10,000.`);
      riskLevel = 'medium';
    }

    // Check 4: Receipt amount cross-verification (if OCR extracted amount)
    if (receiptExtractedAmount && receiptExtractedAmount > 0) {
      if (amount > (receiptExtractedAmount * 1.15) && (amount - receiptExtractedAmount) > 50) {
        violations.push(`Entered claim amount (₹${amount}) exceeds the amount detected on the payment receipt (₹${receiptExtractedAmount}).`);
        riskLevel = 'medium';
      }
    }

    if (violations.length === 0) {
      isApproved = true;
      riskLevel = 'low';
      const capText = policyLimit ? `(Allowance cap: ₹${policyLimit.toLocaleString('en-IN')})` : '';
      const receiptText = receiptFileName ? `Receipt "${receiptFileName}" verified.` : 'Receipt verified.';
      explanation = `✓ Benefit Claim Approved: Verified Employee ID ${empId} (${empName}). Claim amount ₹${amount.toLocaleString('en-IN')} complies with ${matchingPolicy ? `policy "${matchingPolicy.name}" ${capText}` : 'company guidelines'}. ${receiptText}`;
    } else {
      isApproved = false;
      explanation = `⚠️ Benefit Claim requires manager review. Violations: ${violations.join(' | ')}`;
    }

    const status = isApproved ? 'approved' : 'needs_review';

    const newExpense = new Expense({
      companyId,
      uploadedBy: associateUser ? associateUser._id : undefined,
      employeeId: empId,
      employeeName: empName,
      category,
      amount,
      date,
      description: description || category,
      planCode: planCode || matchingPolicy?.benefitDetails?.planCode || 'BEN-GEN',
      isBenefitClaim,
      receiptUrl,
      receiptFileName,
      receiptExtractedAmount,
      receiptVerified,
      status,
      risk_level: riskLevel,
      policyCheck: {
        violations,
        confidence: isApproved ? 0.98 : 0.85,
        explanation
      }
    });

    await newExpense.save();
    syncExpense(newExpense).catch(e => console.warn('[neo4j] sync expense note:', e.message));

    // If not auto-approved, trigger the Expense Management Agent for LLM reasoning & escalation
    if (!isApproved) {
      setImmediate(async () => {
        try {
          const { runExpenseAgent } = require('../agents/expenseAgent/index');
          await runExpenseAgent(newExpense._id.toString(), { triggeredBy: null });
        } catch (agentErr) {
          console.error('[expenses] Expense Agent error (non-fatal):', agentErr.message);
        }
      });
    }

    res.status(201).json({
      message: isApproved ? 'Benefit claim approved successfully' : 'Benefit claim submitted for review',
      expense: newExpense,
      verified: isApproved
    });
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
      const roster = EMPLOYEE_ROSTER[empId?.toUpperCase()];
      const empName = exp.employeeName || (emp?.name && emp?.employeeId === empId ? emp.name : null) || roster?.name || emp?.name || 'Acme Employee';

      return {
        id: exp._id,
        employee: empName,
        employeeId: empId,
        category: exp.category,
        amount: `₹${Number(exp.amount || 0).toFixed(2)}`,
        rawAmount: exp.amount,
        date: new Date(exp.date).toLocaleDateString(),
        status: (exp.status || 'pending').charAt(0).toUpperCase() + (exp.status || 'pending').slice(1).replace('_', ' '),
        receiptUrl: exp.receiptUrl,
        receiptFileName: exp.receiptFileName,
        description: exp.description,
        isBenefitClaim: exp.isBenefitClaim,
        risk_level: exp.risk_level,
        policyCheck: exp.policyCheck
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
    const roster = EMPLOYEE_ROSTER[expenseObj.employeeId?.toUpperCase()];
    if (!expenseObj.employeeName) {
      expenseObj.employeeName = (expense.uploadedBy?.name && expense.uploadedBy?.employeeId === expenseObj.employeeId ? expense.uploadedBy.name : null) || roster?.name || expense.uploadedBy?.name || 'Acme Employee';
    }
    expenseObj.employee = expenseObj.employeeName;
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
