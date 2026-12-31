const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Payment = require('../models/Payment');
const { syncPayment } = require('../services/neo4jSync');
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
    syncPayment(payment).catch(e => console.warn('[neo4j] sync payment note:', e.message));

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
    const { action, note, recipientEmail } = req.body; // action: 'reminder_sent' | 'contacted' | 'disputed' | 'escalated'

    const user = await User.findOne({ email: req.user.sub });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const payment = await Payment.findOne({ _id: req.params.id, companyId });
    if (!payment) return res.status(404).json({ error: 'Payment not found' });

    let emailDelivery = null;

    // If sending a reminder, deliver real automated email
    if (action === 'reminder_sent') {
      const emailService = require('../services/emailService');
      const Company = require('../models/Company');
      const company = companyId ? await Company.findById(companyId) : null;
      const companyName = company?.name || 'Talfyn AI';

      const diff = Date.now() - new Date(payment.dueDate).getTime();
      const daysOverdue = Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
      const testMailbox = process.env.TEST_MAILBOX || (process.env.SMTP_USER && process.env.SMTP_USER.includes('@') ? process.env.SMTP_USER : null);
      const targetEmail = recipientEmail || testMailbox || `${payment.vendor.toLowerCase().replace(/[^a-z0-9]/g, '')}@example.com`;

      const attempt = (payment.followUpCount || 0) + 1;
      payment.followUpCount = attempt;
      payment.lastFollowUpDate = new Date();
      payment.status = 'follow_up';

      emailDelivery = await emailService.sendPaymentReminderEmail({
        to: targetEmail,
        vendorName: payment.vendor,
        amount: payment.amount,
        dueDate: payment.dueDate,
        daysOverdue,
        draftMessage: note || payment.lastDraftMessage,
        attemptNumber: attempt,
        companyName
      });
    }

    // Log the follow-up
    const deliveredTo = emailDelivery?.to || recipientEmail || emailDelivery?.originalTo || 'testing mailbox';
    const recordedNote = emailDelivery?.success
      ? (note ? `${note} (Emailed to ${deliveredTo})` : `Automated reminder emailed to ${deliveredTo}`)
      : (note || `Follow-up action: ${action}`);

    payment.followUpHistory.push({
      action,
      note: recordedNote,
      performedBy: user._id,
      performedAt: new Date()
    });

    // Update the payment status based on the action
    if (action === 'disputed') payment.status = 'disputed';
    else if (action === 'escalated') payment.status = 'follow_up';

    await payment.save();
    syncPayment(payment).catch(e => console.warn('[neo4j] sync payment note:', e.message));
    res.json({ message: 'Follow-up logged and email processed', payment, emailDelivery });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to log follow-up' });
  }
});

// PUT: Mark a payment as completed
router.put('/:id/complete', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const payment = await Payment.findOneAndUpdate(
      { _id: req.params.id, companyId },
      { status: 'completed' },
      { returnDocument: 'after' }
    );
    if (!payment) return res.status(404).json({ error: 'Payment not found' });
    syncPayment(payment).catch(e => console.warn('[neo4j] sync payment note:', e.message));
    res.json({ message: 'Payment marked as completed', payment });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to complete payment' });
  }
});

module.exports = router;
