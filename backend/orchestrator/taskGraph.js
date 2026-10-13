'use strict';

/**
 * orchestrator/taskGraph.js
 *
 * Implements the "Understand → Plan" engine of the central orchestrator.
 * Given an incoming business event type and payload, determines the initial
 * agent task(s) to execute and evaluates dynamic transitions / sequential
 * chains (e.g. bank reconciliation mismatch triggering fraud investigation).
 */

const SUPPORTED_EVENTS = [
  'invoice',
  'expense',
  'bankTransaction',
  'payment',
  'fraudCheck',
  'report'
];

/**
 * Build the initial execution plan for a business event.
 *
 * @param {string} eventType - One of SUPPORTED_EVENTS
 * @param {Object} payload   - Event data payload
 * @returns {Object} Execution plan containing steps and metadata
 */
function planTaskGraph(eventType, payload = {}) {
  if (!SUPPORTED_EVENTS.includes(eventType)) {
    throw new Error(
      `Unsupported business event type: '${eventType}'. Must be one of: ${SUPPORTED_EVENTS.join(', ')}`
    );
  }

  const steps = [];

  switch (eventType) {
    case 'invoice': {
      const invoiceId = payload.invoiceId || payload.id;
      if (!invoiceId) {
        throw new Error("Payload for 'invoice' event requires 'invoiceId'");
      }
      steps.push({
        stepId: 'invoice_process',
        agent: 'invoiceAgent',
        description: `Process and validate invoice ${invoiceId}`,
        input: { invoiceId }
      });
      break;
    }

    case 'expense': {
      const expenseId = payload.expenseId || payload.id;
      if (!expenseId) {
        throw new Error("Payload for 'expense' event requires 'expenseId'");
      }
      steps.push({
        stepId: 'expense_process',
        agent: 'expenseAgent',
        description: `Evaluate expense ${expenseId} against company policies`,
        input: { expenseId }
      });
      break;
    }

    case 'bankTransaction': {
      const transactionId = payload.transactionId || payload.id;
      if (!transactionId) {
        throw new Error("Payload for 'bankTransaction' event requires 'transactionId'");
      }
      steps.push({
        stepId: 'bank_recon',
        agent: 'bankReconAgent',
        description: `Reconcile bank transaction ${transactionId} with internal ledger`,
        input: { transactionId }
      });
      break;
    }

    case 'payment': {
      steps.push({
        stepId: 'payment_followup',
        agent: 'paymentAgent',
        description: 'Execute payment follow-up scan / reminder dispatch',
        input: {
          companyId: payload.companyId,
          paymentId: payload.paymentId || payload.id
        }
      });
      break;
    }

    case 'fraudCheck': {
      const transactionId = payload.transactionId || payload.id;
      if (!transactionId) {
        throw new Error("Payload for 'fraudCheck' event requires 'transactionId'");
      }
      steps.push({
        stepId: 'fraud_investigation',
        agent: 'fraudAgent',
        description: `Perform anomaly detection & fraud investigation on ${transactionId}`,
        input: { transactionId }
      });
      break;
    }

    case 'report': {
      const dateRange = payload.dateRange || {
        startDate: payload.startDate,
        endDate: payload.endDate,
        label: payload.label
      };
      steps.push({
        stepId: 'financial_reporting',
        agent: 'reportingAgent',
        description: `Generate periodic financial report for ${dateRange.label || 'requested period'}`,
        input: { dateRange }
      });
      break;
    }
  }

  return {
    eventType,
    steps,
    plannedAt: new Date()
  };
}

/**
 * Determine the next sequential step (if any) based on the outcome of
 * the step just executed.
 *
 * @param {Object} currentStep - The step that just finished
 * @param {Object} stepResult  - The result returned by the agent
 * @param {Object} payload     - Original event payload
 * @returns {Object|null} Next step to execute, or null if workflow is complete
 */
function getNextStep(currentStep, stepResult, payload = {}) {
  if (!currentStep || !stepResult) return null;

  // ── Sequential Chain 1: Bank Reconciliation Mismatch → Fraud Agent ──────────
  if (currentStep.agent === 'bankReconAgent') {
    const isMismatch =
      stepResult.decision === 'escalate' ||
      stepResult.decision === 'unmatched' ||
      stepResult.transaction?.status === 'exception' ||
      stepResult.transaction?.status === 'unmatched';

    if (isMismatch) {
      const txnId =
        payload.transactionId ||
        payload.id ||
        currentStep.input?.transactionId ||
        stepResult.transaction?._id;

      return {
        stepId: 'fraud_anomaly_check',
        agent: 'fraudAgent',
        description: `Investigate bank reconciliation discrepancy for transaction ${txnId}`,
        input: { transactionId: txnId },
        chainReason: `Bank reconciliation mismatch (decision: ${stepResult.decision}) triggered automated fraud investigation`
      };
    }
  }

  // ── Sequential Chain 2: Critical Invoice Anomaly → Fraud Agent ───────────────
  if (currentStep.agent === 'invoiceAgent') {
    const invoice = stepResult.invoice;
    const isCriticalRisk =
      stepResult.decision === 'escalated' &&
      (invoice?.risk_level === 'critical' || invoice?.risk_level === 'high');

    if (isCriticalRisk && invoice?._id) {
      return {
        stepId: 'fraud_anomaly_check',
        agent: 'fraudAgent',
        description: `Investigate high-risk invoice anomaly for ${invoice._id}`,
        input: { transactionId: invoice._id },
        chainReason: `High-risk invoice anomaly (risk: ${invoice.risk_level}) triggered fraud anomaly investigation`
      };
    }
  }

  return null;
}

module.exports = {
  SUPPORTED_EVENTS,
  planTaskGraph,
  getNextStep
};
