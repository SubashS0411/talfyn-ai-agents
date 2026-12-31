'use strict';

/**
 * Payment Follow-up Agent
 *
 * Entry point: runPaymentAgent(options)
 *
 * Pipeline:
 *   1. QUERY: Scan for overdue payments (due date passed, status !== 'completed').
 *   2. EVALUATE: Check for disputes or repeated follow-ups exceeding max threshold.
 *   3. DRAFT: Use local Qwen LLM (services/llmService.js) to compose context-aware
 *      reminders (gentle check-in vs. firm reminder vs. urgent notice).
 *   4. QUEUE: Queue delivery via BullMQ (services/queueService.js).
 *   5. TRACK: Increment followUpCount, append followUpHistory, update Payment state.
 *   6. ESCALATE: Automatically route disputed or unresponsive payments to human review.
 *   7. AUDIT: Log every follow-up draft, queue dispatch, and escalation in AuditLog.
 */

const Payment      = require('../../models/Payment');
const Company      = require('../../models/Company');
const Approval     = require('../../models/Approval');
const User         = require('../../models/User');
const llmService   = require('../../services/llmService');
const queueService = require('../../services/queueService');
const { logStep }  = require('../../services/auditService');

const MAX_FOLLOW_UPS = 3; // After 3 attempts, escalate to human review

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getDaysOverdue(dueDate) {
  const diff = Date.now() - new Date(dueDate).getTime();
  return Math.max(1, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

/**
 * Create an Approval record to surface disputed or unresponsive payments in the UI.
 */
async function escalateToHuman(payment, reason, riskLevel = 'medium', aiRecommendation = 'Human review required.') {
  const assignee = await User.findOne({
    company_id: String(payment.companyId),
    role:       { $in: ['Manager', 'Admin', 'Finance Manager'] },
    status:     'active'
  });
  const fallbackUser = assignee || await User.findOne({ company_id: String(payment.companyId) });

  return await Approval.create({
    companyId:        payment.companyId,
    requestedBy:      fallbackUser?._id,
    assignedTo:       assignee?._id || undefined,
    entityType:       'Payment',
    entityId:         payment._id,
    title:            `Payment Follow-up: ${payment.vendor} — ₹${payment.amount} — human review required`,
    amount:           payment.amount,
    risk_level:       riskLevel,
    aiRecommendation,
    reason
  });
}

/**
 * Generate a context-appropriate follow-up message using Qwen LLM.
 * Falls back to deterministic templates if Ollama is unavailable.
 */
async function draftFollowUpMessage(payment, companyName, attemptNumber) {
  const daysOverdue = getDaysOverdue(payment.dueDate);

  let toneGuidance = '';
  if (attemptNumber === 1) {
    toneGuidance = 'Tone: Friendly, courteous, and polite check-in. Inquire if invoice was received, mention the due date just passed, and offer to resend payment details.';
  } else if (attemptNumber === 2) {
    toneGuidance = 'Tone: Professional, direct, and firmer reminder. State clearly that payment is overdue by ' + daysOverdue + ' days, request a confirmed remittance date or payment transaction reference.';
  } else {
    toneGuidance = 'Tone: Formal, urgent notice. Warn that account is significantly overdue (' + daysOverdue + ' days), advise that services may be paused or sent to finance escalation, and urge immediate settlement today.';
  }

  const prompt = `
You are the automated accounts receivable assistant for "${companyName}".
Draft a concise email reminder to vendor/client "${payment.vendor}" regarding an overdue payment.

Details:
- Vendor / Account: ${payment.vendor}
- Outstanding Amount: $${payment.amount}
- Due Date: ${new Date(payment.dueDate).toLocaleDateString()}
- Days Overdue: ${daysOverdue} days
- Follow-up Attempt: #${attemptNumber} of ${MAX_FOLLOW_UPS}
- ${toneGuidance}

Requirements:
- Keep it under 120 words.
- Include Subject line and Body.
- Do NOT use generic markdown fences. Output plain text message.
`;

  try {
    const drafted = await llmService.generate(prompt);
    if (drafted && drafted.trim().length > 20) {
      return drafted.trim();
    }
  } catch (err) {
    console.warn('[paymentAgent] LLM generation failed, using fallback template:', err.message);
  }

  // Deterministic Fallback Template
  if (attemptNumber === 1) {
    return `Subject: Courtesy Reminder: Payment for ${payment.vendor} ($${payment.amount})\n\nDear ${payment.vendor} Team,\n\nWe wanted to kindly check in regarding invoice payment of $${payment.amount}, which was due on ${new Date(payment.dueDate).toLocaleDateString()}. Please let us know if you need another copy of the invoice or if payment has already been sent.\n\nWarm regards,\nFinance Team - ${companyName}`;
  } else if (attemptNumber === 2) {
    return `Subject: Second Notice: Overdue Balance ($${payment.amount}) - ${payment.vendor}\n\nDear ${payment.vendor} Accounts,\n\nOur records indicate payment of $${payment.amount} is currently ${daysOverdue} days overdue. Please reply with your estimated payment confirmation or remittance reference at your earliest convenience.\n\nBest regards,\nAccounts Department - ${companyName}`;
  } else {
    return `Subject: URGENT: Final Notice for Overdue Payment ($${payment.amount}) - ${payment.vendor}\n\nAttention Accounts Manager,\n\nPayment of $${payment.amount} is now critically overdue by ${daysOverdue} days. Please remit payment immediately to prevent account suspension or further escalation.\n\nSincerely,\nFinance Director - ${companyName}`;
  }
}

// ─── Main Agent Function ──────────────────────────────────────────────────────

/**
 * Run the Payment Follow-up Agent.
 *
 * @param {Object} [options]
 * @param {string} [options.paymentId]   - Optional: process a single payment
 * @param {string} [options.companyId]   - Optional: filter by company
 * @param {string} [options.triggeredBy] - Optional user ID
 * @returns {Promise<Object>}            - Summary of processed, queued, and escalated items
 */
async function runPaymentAgent(options = {}) {
  const { paymentId, companyId, triggeredBy } = options;
  const now = new Date();

  // ── STEP 1: QUERY OVERDUE PAYMENTS ──────────────────────────────────────────
  const query = {
    status: { $in: ['upcoming', 'due', 'overdue', 'follow_up', 'disputed'] },
    status: { $ne: 'completed' }
  };

  if (paymentId) {
    query._id = paymentId;
  } else {
    query.dueDate = { $lt: now };
    if (companyId) query.companyId = companyId;
  }

  const overduePayments = await Payment.find(query);

  const results = [];
  let queuedCount = 0;
  let escalatedCount = 0;

  for (const payment of overduePayments) {
    const pCompanyId = payment.companyId?.toString();
    const company = pCompanyId ? await Company.findById(pCompanyId) : null;
    const companyName = company?.name || 'Talfyn AI';

    try {
      // ── STEP 2: EVALUATE ESCALATION CONDITIONS ───────────────────────────────

      // 2A: Disputed Terms
      if (payment.status === 'disputed') {
        const reason = `Payment to "${payment.vendor}" ($${payment.amount}) is currently flagged as disputed.`;
        await escalateToHuman(payment, reason, 'high', 'Contact vendor to resolve terms dispute.');

        payment.aiFollowUpRecommendation = 'Payment terms disputed. Escalated to human review.';
        await payment.save();

        await logStep({
          agent:      'paymentAgent',
          action:     'ESCALATE',
          companyId:  payment.companyId,
          entityType: 'Payment',
          entityId:   payment._id,
          reasoning:  reason,
          decision:   'escalated',
          metadata:   { reason: 'terms_disputed' }
        });

        escalatedCount++;
        results.push({ id: payment._id, action: 'escalated', reason: 'disputed' });
        continue;
      }

      // 2B: Repeated Follow-ups Without Response (Max attempts reached)
      const currentCount = payment.followUpCount || 0;
      if (currentCount >= MAX_FOLLOW_UPS) {
        const days = getDaysOverdue(payment.dueDate);
        const reason = `No response received after ${currentCount} automated reminders. Payment is ${days} days overdue.`;
        await escalateToHuman(payment, reason, 'medium', 'Direct phone call or formal legal collection required.');

        payment.status = 'follow_up';
        payment.aiFollowUpRecommendation = `Max reminders (${MAX_FOLLOW_UPS}) reached. Escalated to human finance review.`;
        await payment.save();

        await logStep({
          agent:      'paymentAgent',
          action:     'ESCALATE',
          companyId:  payment.companyId,
          entityType: 'Payment',
          entityId:   payment._id,
          reasoning:  reason,
          decision:   'escalated',
          metadata:   { followUpCount: currentCount, daysOverdue: days }
        });

        escalatedCount++;
        results.push({ id: payment._id, action: 'escalated', reason: 'max_follow_ups_reached' });
        continue;
      }

      // ── STEP 3: DRAFT CONTEXTUAL FOLLOW-UP MESSAGE ──────────────────────────
      const nextAttempt = currentCount + 1;
      const draftMessage = await draftFollowUpMessage(payment, companyName, nextAttempt);

      await logStep({
        agent:      'paymentAgent',
        action:     'REMINDER_DRAFTED',
        companyId:  payment.companyId,
        entityType: 'Payment',
        entityId:   payment._id,
        input:      { attemptNumber: nextAttempt, vendor: payment.vendor, amount: payment.amount },
        reasoning:  `Drafted attempt #${nextAttempt} reminder via local Qwen LLM.`,
        decision:   'info',
        metadata:   { draftMessage }
      });

      // ── STEP 4: QUEUE DELIVERY VIA BULLMQ / QUEUESERVICE ────────────────────
      const queueResult = await queueService.addFollowUpJob({
        paymentId:    payment._id.toString(),
        vendor:       payment.vendor,
        amount:       payment.amount,
        draftMessage,
        followUpCount: nextAttempt
      });

      // ── STEP 5: TRACK FOLLOW-UP COUNT AND UPDATE STATE ──────────────────────
      payment.followUpCount = nextAttempt;
      payment.lastFollowUpDate = new Date();
      payment.lastDraftMessage = draftMessage;
      payment.status = 'follow_up';
      payment.aiFollowUpRecommendation = `Reminder #${nextAttempt} sent. Awaiting vendor settlement.`;

      payment.followUpHistory.push({
        action:       'reminder_sent',
        note:         `Reminder #${nextAttempt} queued (${queueResult.mode})`,
        draftMessage,
        performedAt:  new Date()
      });

      await payment.save();

      await logStep({
        agent:      'paymentAgent',
        action:     'FOLLOW_UP_QUEUED',
        companyId:  payment.companyId,
        entityType: 'Payment',
        entityId:   payment._id,
        reasoning:  `Dispatched follow-up #${nextAttempt} to ${payment.vendor} via ${queueResult.mode}.`,
        decision:   'approved',
        metadata:   { jobId: queueResult.jobId, mode: queueResult.mode }
      });

      queuedCount++;
      results.push({
        id: payment._id,
        action: 'queued',
        attempt: nextAttempt,
        mode: queueResult.mode,
        draftMessage
      });

    } catch (err) {
      console.error(`[paymentAgent] Error processing payment ${payment._id}:`, err);
      await logStep({
        agent:      'paymentAgent',
        action:     'ERROR',
        companyId:  payment.companyId,
        entityType: 'Payment',
        entityId:   payment._id,
        reasoning:  `Error during follow-up run: ${err.message}`,
        decision:   'error'
      });
      results.push({ id: payment._id, action: 'error', error: err.message });
    }
  }

  return {
    processedCount: overduePayments.length,
    queuedCount,
    escalatedCount,
    results
  };
}

module.exports = {
  runPaymentAgent,
  draftFollowUpMessage,
  MAX_FOLLOW_UPS
};
