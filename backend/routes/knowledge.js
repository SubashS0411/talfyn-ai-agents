const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Policy = require('../models/Policy');

// GET all policies for the user's company
router.get('/', authenticateToken, async (req, res) => {
  try {
    const policies = await Policy.find({ companyId: req.user.company_id }).sort({ createdAt: -1 });
    res.json(policies);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch policies' });
  }
});

// POST a new policy
router.post('/', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const { name, content, force } = req.body;
    
    if (!name || !content) {
      return res.status(400).json({ error: 'Name and content are required' });
    }

    // Call ML Engine to check for conflicts if not forced
    if (!force) {
      try {
        const existingPolicies = await Policy.find({ companyId: req.user.company_id });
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
      isActive: true
    });

    await newPolicy.save();
    res.status(201).json({ message: 'Policy created', policy: newPolicy });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create policy' });
  }
});

// DELETE a policy
router.delete('/:id', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const policy = await Policy.findOneAndDelete({ 
      _id: req.params.id, 
      companyId: req.user.company_id 
    });

    if (!policy) {
      return res.status(404).json({ error: 'Policy not found' });
    }

    res.json({ message: 'Policy deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete policy' });
  }
});

module.exports = router;
