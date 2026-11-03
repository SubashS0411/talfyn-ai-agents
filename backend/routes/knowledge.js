const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Policy = require('../models/Policy');

// Predefined default benefits plans when company hasn't created custom ones yet
const DEFAULT_BENEFITS_PLANS = [
  {
    name: 'Comprehensive Health & Wellness Shield',
    content: 'Full hospitalization, OPD doctor consultations, dental checkups, vision care, and mental health wellness sessions up to ₹50,000 per financial year.',
    category: 'Benefits Plan',
    isBenefitPlan: true,
    status: 'active',
    isActive: true,
    benefitDetails: {
      planCode: 'BEN-HLTH-50K',
      allowance: 50000,
      frequency: 'Annual',
      coverage: 'In-patient hospitalization, outpatient diagnostics, dental scaling, prescription optical lenses, and preventive annual health checkups.',
      eligibility: 'All full-time permanent employees immediately upon joining date.',
      claimProcess: 'Submit hospital or diagnostic center receipt under category "Employee Benefits - Health" with doctor referral.'
    }
  },
  {
    name: 'Executive Travel & Commute Per Diem',
    content: 'Reimbursement for airport transfers, rideshare fares, daily metro/cab commute, and intercity corporate business mileage allowance up to ₹25,000 per month.',
    category: 'Benefits Plan',
    isBenefitPlan: true,
    status: 'active',
    isActive: true,
    benefitDetails: {
      planCode: 'BEN-TRVL-25K',
      allowance: 25000,
      frequency: 'Monthly',
      coverage: 'Airport ride hailing (Uber/Ola), metro smart card recharges, intercity train/flight ticket booking, and self-drive business fuel receipts.',
      eligibility: 'Field operations staff, sales consultants, managers, and corporate leadership.',
      claimProcess: 'Submit official transport receipts and travel itinerary with trip purpose noted.'
    }
  },
  {
    name: 'Professional Upskilling & Certification Grant',
    content: 'Financial grant covering technical certifications, university executive courses, cloud accreditations (AWS, GCP, Azure), and books up to ₹40,000 per year.',
    category: 'Benefits Plan',
    isBenefitPlan: true,
    status: 'active',
    isActive: true,
    benefitDetails: {
      planCode: 'BEN-SKLL-40K',
      allowance: 40000,
      frequency: 'Annual',
      coverage: 'Certification examination fees, official learning course vouchers, technical conference admissions, and educational literature.',
      eligibility: 'Engineering, design, finance, and product teams post-probation period (60 days).',
      claimProcess: 'Attach certification completion diploma or payment invoice under category "Professional Development".'
    }
  },
  {
    name: 'Remote Work & Home Ergonomics Setup',
    content: 'One-time setup reimbursement for ergonomic desk chairs, height-adjustable workstations, monitors, and noise-cancelling accessories up to ₹15,000.',
    category: 'Benefits Plan',
    isBenefitPlan: true,
    status: 'active',
    isActive: true,
    benefitDetails: {
      planCode: 'BEN-WFH-15K',
      allowance: 15000,
      frequency: 'One-time',
      coverage: 'Orthopedic chairs, standing desk converters, external high-resolution monitors, ergonomic keyboards, and high-speed Wi-Fi router setup.',
      eligibility: 'All verified remote and hybrid workforce employees.',
      claimProcess: 'Submit commercial tax invoice displaying employee delivery address.'
    }
  },
  {
    name: 'Daily Meal & Nutrition Voucher Plan',
    content: 'Subsidized work-day lunch meals, cafeteria dining passes, and team collaboration dinners up to ₹5,000 per calendar month.',
    category: 'Benefits Plan',
    isBenefitPlan: true,
    status: 'active',
    isActive: true,
    benefitDetails: {
      planCode: 'BEN-MEAL-05K',
      allowance: 5000,
      frequency: 'Monthly',
      coverage: 'Work-day cafeteria dining, grocery vouchers, food ordering app invoices (Zomato/Swiggy), and team working lunches.',
      eligibility: 'All active on-site and hybrid employees.',
      claimProcess: 'Upload food vendor itemized receipts with date and line-item details.'
    }
  }
];

// Helper to ensure default plans exist in DB for the company
async function ensureDefaultBenefitsPlans(companyId) {
  const existingCount = await Policy.countDocuments({
    companyId,
    $or: [{ isBenefitPlan: true }, { category: 'Benefits Plan' }]
  });

  if (existingCount === 0) {
    const plansToInsert = DEFAULT_BENEFITS_PLANS.map(p => ({
      ...p,
      companyId
    }));
    await Policy.insertMany(plansToInsert);
  }
}

// GET: All policies for the user's company
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    if (companyId) {
      await ensureDefaultBenefitsPlans(companyId);
    }
    const policies = await Policy.find({ companyId }).sort({ createdAt: -1 });
    res.json(policies);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch policies' });
  }
});

// GET: Benefits Plans and Policy Rules dropdown options for the company
router.get('/benefits-plans', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    if (companyId) {
      await ensureDefaultBenefitsPlans(companyId);
    }

    // Return all active policies/rules for the company so ANY rule added in Knowledge & Policies is listed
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
    console.error('[knowledgeRoutes] Error fetching benefits plans:', err);
    res.status(500).json({ error: 'Failed to fetch benefits plans' });
  }
});

// POST: Create a new policy rule or benefits plan
router.post('/', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const { 
      name, 
      content, 
      category = 'General', 
      isBenefitPlan = false, 
      benefitDetails,
      status = 'active',
      force 
    } = req.body;
    
    if (!name || !content) {
      return res.status(400).json({ error: 'Name and content are required' });
    }

    // Call ML Engine to check for conflicts if not forced and not a standard benefit plan
    if (!force && !isBenefitPlan) {
      try {
        const existingPolicies = await Policy.find({ companyId: req.user.company_id, status: 'active' });
        const existingStrings = existingPolicies.map(p => `${p.name}: ${p.content}`);
        
        const fetch = (await import('node-fetch')).default;
        const aiRes = await fetch(`${process.env.ML_ENGINE_URL || 'http://127.0.0.1:8001'}/api/analyze/policy_conflict`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            new_policy: `${name}: ${content}`,
            existing_policies: existingStrings
          })
        });

        if (aiRes.ok) {
          const conflictData = await aiRes.json();
          if (conflictData.has_conflict) {
            return res.status(409).json({ 
              error: 'Conflict Detected', 
              conflict_reason: conflictData.conflict_reason,
              conflicting_policy: conflictData.conflicting_policy
            });
          }
        }
      } catch (aiErr) {
        console.error("Could not reach ML engine for conflict check:", aiErr.message);
      }
    }

    const newPolicy = new Policy({
      companyId: req.user.company_id,
      name,
      content,
      category: isBenefitPlan ? 'Benefits Plan' : category,
      status,
      isActive: status === 'active',
      isBenefitPlan: Boolean(isBenefitPlan || category === 'Benefits Plan' || category === 'Expense Policy'),
      benefitDetails: benefitDetails || {
        planCode: `RULE-${name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase()}`,
        allowance: Number(benefitDetails?.allowance) || 25000,
        frequency: benefitDetails?.frequency || 'Annual',
        coverage: content,
        eligibility: benefitDetails?.eligibility || 'All active company employees',
        claimProcess: benefitDetails?.claimProcess || 'Submit expense report with category matching this policy rule.'
      }
    });

    await newPolicy.save();
    res.status(201).json({ message: 'Policy / Benefit plan created successfully', policy: newPolicy });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create policy' });
  }
});

// PUT: Update an existing policy rule or benefit plan details
router.put('/:id', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const { name, content, category, benefitDetails, status } = req.body;
    const policy = await Policy.findOneAndUpdate(
      { _id: req.params.id, companyId: req.user.company_id },
      { 
        name, 
        content, 
        category, 
        benefitDetails,
        ...(status ? { status, isActive: status === 'active' } : {})
      },
      { returnDocument: 'after' }
    );
    if (!policy) return res.status(404).json({ error: 'Policy not found' });
    res.json({ message: 'Policy updated successfully', policy });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update policy' });
  }
});

// PUT: Temporarily Pause, Stop, or Activate a rule / benefit plan
router.put('/:id/status', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['active', 'paused', 'stopped'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Must be "active", "paused", or "stopped".' });
    }

    const policy = await Policy.findOneAndUpdate(
      { _id: req.params.id, companyId: req.user.company_id },
      { 
        status,
        isActive: status === 'active'
      },
      { returnDocument: 'after' }
    );

    if (!policy) {
      return res.status(404).json({ error: 'Policy not found' });
    }

    const statusAction = status === 'active' ? 'activated' : status === 'paused' ? 'temporarily paused' : 'stopped';
    res.json({
      message: `Rule "${policy.name}" has been ${statusAction}.`,
      policy
    });
  } catch (err) {
    console.error('[knowledgeRoutes] Error updating policy status:', err);
    res.status(500).json({ error: 'Failed to update rule status' });
  }
});

// DELETE: Delete a policy or remove a benefits plan from the dropdown
router.delete('/:id', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const policy = await Policy.findOneAndDelete({ 
      _id: req.params.id, 
      companyId: req.user.company_id 
    });

    if (!policy) {
      return res.status(404).json({ error: 'Policy not found' });
    }

    res.json({ 
      message: `"${policy.name}" removed successfully.`,
      isBenefitPlan: policy.isBenefitPlan
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete policy' });
  }
});

module.exports = router;
