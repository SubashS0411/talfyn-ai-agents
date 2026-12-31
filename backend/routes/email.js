const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const emailService = require('../services/emailService');
const Payment = require('../models/Payment');
const Company = require('../models/Company');
const User = require('../models/User');

// GET: Current status and recent dispatches of the automated email service
router.get('/status', authenticateToken, async (req, res) => {
  try {
    const status = emailService.getEmailServiceStatus();
    res.json(status);
  } catch (err) {
    console.error('[emailRoutes] Error getting email status:', err);
    res.status(500).json({ error: 'Failed to retrieve email service status' });
  }
});

// POST: Send a test email to the authenticated user's address
router.post('/test', authenticateToken, async (req, res) => {
  try {
    const targetEmail = req.body.email || req.user.email || req.user.sub;
    if (!targetEmail) {
      return res.status(400).json({ error: 'Target recipient email address is required' });
    }

    const result = await emailService.sendTestEmail({ to: targetEmail });
    if (!result.success) {
      return res.status(500).json({ error: result.error || 'Failed to dispatch test email' });
    }

    res.json({
      message: `Test email successfully dispatched to ${targetEmail}`,
      details: result
    });
  } catch (err) {
    console.error('[emailRoutes] Error sending test email:', err);
    res.status(500).json({ error: err.message || 'Failed to dispatch test email' });
  }
});

// POST: Dispatch an automated payment reminder to a vendor
router.post('/payment-reminder/:paymentId', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const { recipientEmail, customMessage } = req.body;

    const payment = await Payment.findOne({ _id: req.params.paymentId, companyId });
    if (!payment) {
      return res.status(404).json({ error: 'Payment record not found' });
    }

    const company = await Company.findById(companyId);
    const companyName = company?.name || 'Talfyn AI';

    const testMailbox = process.env.TEST_MAILBOX || (process.env.SMTP_USER && process.env.SMTP_USER.includes('@') ? process.env.SMTP_USER : null);
    const targetEmail = recipientEmail || testMailbox || `${payment.vendor.toLowerCase().replace(/[^a-z0-9]/g, '')}@example.com`;
    const attempt = (payment.followUpCount || 0) + 1;

    const diff = Date.now() - new Date(payment.dueDate).getTime();
    const daysOverdue = Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));

    const result = await emailService.sendPaymentReminderEmail({
      to: targetEmail,
      vendorName: payment.vendor,
      amount: payment.amount,
      dueDate: payment.dueDate,
      daysOverdue,
      draftMessage: customMessage || payment.lastDraftMessage,
      attemptNumber: attempt,
      companyName
    });

    if (!result.success) {
      return res.status(500).json({ error: result.error || 'Failed to deliver automated email' });
    }

    // Update payment record history
    payment.followUpCount = attempt;
    payment.lastFollowUpDate = new Date();
    payment.status = 'follow_up';
    payment.followUpHistory.push({
      action: 'reminder_sent',
      note: `Automated email reminder #${attempt} dispatched to ${targetEmail}`,
      performedAt: new Date()
    });
    await payment.save();

    res.json({
      message: `Automated reminder email sent to ${targetEmail}`,
      delivery: result,
      payment
    });
  } catch (err) {
    console.error('[emailRoutes] Error dispatching reminder email:', err);
    res.status(500).json({ error: err.message || 'Failed to deliver automated reminder email' });
  }
});

module.exports = router;
