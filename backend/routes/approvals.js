const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Approval = require('../models/Approval');
const User = require('../models/User');

// GET: List approvals with optional status tab filter
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const { status } = req.query;

    const query = { companyId };
    if (status && status !== 'all') query.status = status;

    const approvals = await Approval.find(query)
      .populate('requestedBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('decisionBy', 'name email')
      .sort({ createdAt: -1 });

    res.json(approvals);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch approvals' });
  }
});

// POST: Create a new approval request (called internally when needed)
router.post('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const { entityType, entityId, title, amount, risk_level, aiRecommendation, reason } = req.body;

    const requestedByUser = await User.findOne({ email: req.user.sub });
    if (!requestedByUser) return res.status(404).json({ error: 'User not found' });

    const approval = new Approval({
      companyId,
      requestedBy: requestedByUser._id,
      entityType,
      entityId,
      title,
      amount,
      risk_level,
      aiRecommendation,
      reason
    });

    await approval.save();
    res.status(201).json({ message: 'Approval request created', approval });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create approval request' });
  }
});

// Helper to process a decision
const processDecision = async (req, res, newStatus) => {
  try {
    const companyId = req.user.company_id;
    const { decisionNote } = req.body;

    const decisionByUser = await User.findOne({ email: req.user.sub });
    if (!decisionByUser) return res.status(404).json({ error: 'User not found' });

    const approval = await Approval.findOneAndUpdate(
      { _id: req.params.id, companyId, status: 'pending' }, // Only act on pending
      {
        status: newStatus,
        decisionNote,
        decisionBy: decisionByUser._id,
        decisionAt: new Date()
      },
      { returnDocument: 'after' }
    );

    if (!approval) return res.status(404).json({ error: 'Approval not found or already decided' });
    res.json({ message: `Approval ${newStatus}`, approval });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: `Failed to ${newStatus} approval` });
  }
};

// PUT: Approve
router.put('/:id/approve', authenticateToken, (req, res) => processDecision(req, res, 'approved'));

// PUT: Reject
router.put('/:id/reject', authenticateToken, (req, res) => processDecision(req, res, 'rejected'));

// PUT: Delegate
router.put('/:id/delegate', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const { delegateToEmail, decisionNote } = req.body;

    const delegateToUser = await User.findOne({ email: delegateToEmail, company_id: companyId });
    if (!delegateToUser) return res.status(404).json({ error: `User ${delegateToEmail} not found in your company` });

    const approval = await Approval.findOneAndUpdate(
      { _id: req.params.id, companyId, status: 'pending' },
      {
        status: 'delegated',
        assignedTo: delegateToUser._id,
        decisionNote,
        decisionAt: new Date()
      },
      { returnDocument: 'after' }
    );

    if (!approval) return res.status(404).json({ error: 'Approval not found or already decided' });
    res.json({ message: 'Approval delegated', approval });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delegate approval' });
  }
});

module.exports = router;
