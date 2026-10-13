'use strict';

/**
 * orchestrator/escalationManager.js
 *
 * Implements the "Verify → Escalate" step of the central orchestrator.
 * After an agent returns its result, checks if human review was requested.
 * If so, ensures an Approval record (models/Approval.js) exists, creates or
 * updates it, and issues an in-app notification and audit trail entry.
 */

const Approval = require('../models/Approval');
const User     = require('../models/User');
const { logStep } = require('../services/auditService');

/**
 * Inspect an agent execution result and determine whether escalation
 * is required.
 *
 * @param {string} agent   - Agent name (e.g. 'invoiceAgent', 'bankReconAgent')
 * @param {Object} result  - Result returned by the agent
 * @returns {boolean}
 */
function isEscalationRequested(agent, result) {
  if (!result) return false;

  // Direct decision flag
  if (result.decision === 'escalate' || result.decision === 'escalated') {
    return true;
  }

  // Fraud Agent flag
  if (result.flagged === true || result.alert) {
    return true;
  }

  // Financial Reporting Agent discrepancy flag
  if (result.isReliable === false || result.status === 'flagged') {
    return true;
  }

  // Payment Agent escalation count
  if (result.escalatedCount && result.escalatedCount > 0) {
    return true;
  }

  // Entity-level exception status
  if (result.transaction?.status === 'exception' || result.invoice?.status === 'escalated') {
    return true;
  }

  return false;
}

/**
 * Derive the entity type, ID, amount, title, and reason for the approval record.
 */
function extractEntityMetadata(agent, result, payload = {}) {
  let entityType = 'Other';
  let entityId = null;
  let title = 'Human Review Required';
  let amount = 0;
  let riskLevel = 'medium';
  let reason = result.reason || result.explanation || 'Agent requested human review.';
  let aiRecommendation = result.recommendation || 'Please review and approve or reject.';

  switch (agent) {
    case 'invoiceAgent': {
      entityType = 'Invoice';
      const inv = result.invoice || {};
      entityId = inv._id || payload.invoiceId || payload.id;
      amount = inv.extractedData?.amount || inv.totalAmount || 0;
      title = `Invoice ${inv.invoiceNumber || inv.fileName || entityId} — review required`;
      riskLevel = inv.risk_level || 'high';
      break;
    }

    case 'expenseAgent': {
      entityType = 'Expense';
      const exp = result.expense || {};
      entityId = exp._id || payload.expenseId || payload.id;
      amount = exp.amount || 0;
      title = `Expense: ${exp.category || 'Claim'} — ₹${amount} — review required`;
      riskLevel = 'medium';
      break;
    }

    case 'bankReconAgent': {
      entityType = 'BankTransaction';
      const txn = result.transaction || {};
      entityId = txn._id || payload.transactionId || payload.id;
      amount = txn.amount || 0;
      title = `Bank Recon: ${txn.description || 'Transaction'} — ₹${amount} — review required`;
      riskLevel = 'high';
      break;
    }

    case 'fraudAgent': {
      entityType = 'FraudAlert';
      const alert = result.alert || {};
      entityId = alert._id || result.approvalId || payload.transactionId;
      amount = payload.amount || 0;
      title = `Fraud Alert: Risk Score ${result.riskScore || alert.riskScore || 'High'}`;
      riskLevel = 'critical';
      aiRecommendation = result.recommendation || 'Block transaction and verify vendor identity.';
      break;
    }

    case 'reportingAgent': {
      entityType = 'Report';
      const rep = result.report || {};
      entityId = rep._id;
      amount = rep.metrics?.cashFlow?.totalOutflow || 0;
      title = `Financial Report Discrepancy: ${rep.period?.label || 'Period'}`;
      riskLevel = 'high';
      aiRecommendation = 'Resolve ledger data contradictions before publishing.';
      break;
    }

    case 'paymentAgent': {
      entityType = 'Payment';
      entityId = payload.paymentId || payload.id;
      amount = payload.amount || 0;
      title = 'Payment Collection Dispute / Unresponsive Review';
      riskLevel = 'high';
      break;
    }
  }

  return { entityType, entityId, title, amount, riskLevel, reason, aiRecommendation };
}

/**
 * Verify whether an escalation is needed. If so, create or update the
 * Approval record, dispatch an in-app notification, and log to auditService.
 *
 * @param {Object} params
 * @param {string} params.agent   - Name of the agent that just ran
 * @param {Object} params.result  - Result returned by the agent
 * @param {Object} params.payload - Initial payload
 * @returns {Promise<Object>} Escalation verification outcome
 */
async function verifyAndEscalate({ agent, result, payload = {} }) {
  const needsEscalation = isEscalationRequested(agent, result);
  if (!needsEscalation) {
    return { escalated: false };
  }

  const companyId =
    payload.companyId ||
    result.companyId ||
    result.invoice?.companyId ||
    result.expense?.companyId ||
    result.transaction?.companyId ||
    result.alert?.companyId ||
    result.report?.companyId;

  const meta = extractEntityMetadata(agent, result, payload);

  let approval = null;

  // 1. Check if the agent already created an Approval (e.g. result.approvalId)
  if (result.approvalId) {
    approval = await Approval.findById(result.approvalId).catch(() => null);
  }

  // 2. Check if an active Approval already exists for this entity
  if (!approval && meta.entityId) {
    approval = await Approval.findOne({
      entityType: meta.entityType,
      entityId:   meta.entityId,
      status:     'pending'
    }).catch(() => null);
  }

  // 3. Create Approval record if not found
  if (!approval && meta.entityId && companyId) {
    const assignee = await User.findOne({
      company_id: String(companyId),
      role:       { $in: ['Manager', 'Admin', 'Finance Manager'] },
      status:     'active'
    }).catch(() => null);

    const fallbackUser = assignee || await User.findOne({ company_id: String(companyId) }).catch(() => null);

    approval = await Approval.create({
      companyId,
      requestedBy:      fallbackUser?._id,
      assignedTo:       assignee?._id || undefined,
      entityType:       meta.entityType,
      entityId:         meta.entityId,
      title:            meta.title,
      amount:           meta.amount,
      risk_level:       meta.riskLevel,
      aiRecommendation: meta.aiRecommendation,
      reason:           meta.reason,
      status:           'pending'
    }).catch((err) => {
      console.warn('[escalationManager] Could not create Approval document:', err.message);
      return null;
    });
  }

  const approvalId = approval?._id || result.approvalId;

  // 4. In-App Notification (Structured log + audit event)
  console.log(
    `[ORCHESTRATOR-NOTIFY] ⚠️ Human escalation triggered: ${meta.title} | Reason: ${meta.reason} | Approval: ${approvalId || 'N/A'}`
  );

  await logStep({
    agent:      'orchestrator',
    action:     'ESCALATION_NOTIFICATION_DISPATCHED',
    companyId,
    entityType: meta.entityType,
    entityId:   meta.entityId,
    input:      { agent, approvalId },
    reasoning:  `Dispatched in-app review notification for ${meta.title}. Reason: ${meta.reason}`,
    decision:   'escalated',
    metadata:   {
      approvalId,
      riskLevel: meta.riskLevel,
      title:     meta.title
    }
  });

  return {
    escalated:  true,
    approvalId,
    entityType: meta.entityType,
    entityId:   meta.entityId,
    reason:     meta.reason,
    riskLevel:  meta.riskLevel,
    notified:   true
  };
}

module.exports = {
  isEscalationRequested,
  verifyAndEscalate
};
