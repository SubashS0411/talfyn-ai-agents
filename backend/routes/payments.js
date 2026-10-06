const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Payment = require('../models/Payment');
const User = require('../models/User');

// GET: List payments with optional status tab filter
// e.g. GET /api/payments?status=overdue
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const { status } = req.query;

    // Auto-update overdue statuses before fetching
    await Payment.updateMany(
      { companyId, dueDate: { $lt: new Date() }, status: 'upcoming' },
      { $set: { status: 'overdue' } }
    );

    const query = { companyId };
    if (status && status !== 'all') query.status = status;

    const payments = await Payment.find(query)
      .populate('invoiceId', 'fileName extractedData')
      .sort({ dueDate: 1 });

    res.json(payments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
});

// POST: Create a payment record (triggered when invoice is approved)
router.post('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const { invoiceId, vendor, amount, dueDate } = req.body;

    const payment = new Payment({ companyId, invoiceId, vendor, amount, dueDate });
    await payment.save();

    res.status(201).json({ message: 'Payment scheduled', payment });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create payment' });
  }
});

// POST: Send a reminder / log a follow-up action
router.post('/:id/follow-up', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const { action, note } = req.body; // action: 'reminder_sent' | 'contacted' | 'disputed' | 'escalated'

    const user = await User.findOne({ email: req.user.sub });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const payment = await Payment.findOne({ _id: req.params.id, companyId });
    if (!payment) return res.status(404).json({ error: 'Payment not found' });

    // Log the follow-up
    payment.followUpHistory.push({
      action,
      note,
      performedBy: user._id,
      performedAt: new Date()
    });

    // Update the payment status based on the action
    if (action === 'disputed') payment.status = 'disputed';
    else if (action === 'escalated') payment.status = 'follow_up';

    await payment.save();
    res.json({ message: 'Follow-up logged', payment });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to log follow-up' });
  }
});

// PUT: Mark a payment as completed
router.put('/:id/complete', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const payment = await Payment.findOneAndUpdate(
      { _id: req.params.id, companyId },
      { status: 'completed' },
      { new: true }
    );
    if (!payment) return res.status(404).json({ error: 'Payment not found' });
    res.json({ message: 'Payment marked as completed', payment });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to complete payment' });
  }
});

module.exports = router;
