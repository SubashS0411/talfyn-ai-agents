'use strict';

/**
 * backend/orchestrator/index.js
 *
 * Central Orchestrator for Talfyn AI.
 * Coordinates all six agents:
 *   - invoiceAgent
 *   - expenseAgent
 *   - bankReconAgent
 *   - paymentAgent
 *   - fraudAgent
 *   - reportingAgent
 *
 * Exposes a single unified entry point:
 *   handleBusinessEvent(eventType, payload, options)
 *
 * Features:
 *   1. Understand → Plan via taskGraph.js
 *   2. Asynchronous execution via BullMQ (queueService.js) with sync fallback
 *   3. Dynamic sequential chaining (e.g. bank recon mismatch → fraud agent)
 *   4. Verify → Escalate via escalationManager.js (Approval model + notifications)
 *   5. End-to-end audit logging via auditService.js
 */

const { planTaskGraph, getNextStep, SUPPORTED_EVENTS } = require('./taskGraph');
const { verifyAndEscalate } = require('./escalationManager');
const queueService = require('../services/queueService');
const { logStep } = require('../services/auditService');

/**
 * Dispatch an execution call to the target agent module.
 *
 * @param {string} agentName - Name of the agent module
 * @param {Object} input     - Inputs required by the agent
 * @param {Object} context   - Contextual data (companyId, triggeredBy, etc.)
 * @returns {Promise<Object>} Agent result
 */
async function dispatchAgent(agentName, input = {}, context = {}) {
  const triggeredBy = context.triggeredBy || 'orchestrator';
  const companyId   = context.companyId;

  switch (agentName) {
    case 'invoiceAgent': {
      const { runInvoiceAgent } = require('../agents/invoiceAgent');
      return await runInvoiceAgent(input.invoiceId, { triggeredBy, companyId });
    }

    case 'expenseAgent': {
      const { runExpenseAgent } = require('../agents/expenseAgent');
      return await runExpenseAgent(input.expenseId, { triggeredBy, companyId });
    }

    case 'bankReconAgent': {
      const { runBankReconAgent } = require('../agents/bankReconAgent');
      return await runBankReconAgent(input.transactionId, { triggeredBy, companyId });
    }

    case 'paymentAgent': {
      const { runPaymentAgent } = require('../agents/paymentAgent');
      return await runPaymentAgent({
        companyId,
        paymentId: input.paymentId,
        triggeredBy
      });
    }

    case 'fraudAgent': {
      const { runFraudAgent } = require('../agents/fraudAgent');
      return await runFraudAgent(input.transactionId, { triggeredBy, companyId });
    }

    case 'reportingAgent': {
      const { runReportingAgent } = require('../agents/reportingAgent');
      return await runReportingAgent(input.dateRange || {}, { companyId, triggeredBy });
    }

    default:
      throw new Error(`Unknown agent: '${agentName}'`);
  }
}

/**
 * Execute the end-to-end orchestration pipeline for an event.
 *
 * @param {string} eventType - Business event type
 * @param {Object} payload   - Event payload
 * @param {Object} [options] - Options
 * @returns {Promise<Object>} Full orchestration outcome
 */
async function executePipeline(eventType, payload = {}, options = {}) {
  const companyId = payload.companyId;

  // 1. Audit event arrival
  await logStep({
    agent:      'orchestrator',
    action:     'EVENT_RECEIVED',
    companyId,
    input:      { eventType, payloadKeys: Object.keys(payload) },
    reasoning:  `Central Orchestrator received business event '${eventType}'.`,
    decision:   'info'
  });

  // 2. Understand → Plan
  const plan = planTaskGraph(eventType, payload);

  await logStep({
    agent:      'orchestrator',
    action:     'PLAN_GENERATED',
    companyId,
    input:      { eventType, steps: plan.steps.map(s => s.agent) },
    reasoning:  `Task graph planned ${plan.steps.length} step(s): [${plan.steps.map(s => s.agent).join(', ')}]`,
    decision:   'info'
  });

  const executedSteps = [];
  const escalations = [];
  const stepsToRun = [...plan.steps];

  // 3. Sequential execution loop with dynamic chaining
  let iteration = 0;
  const MAX_CHAIN_DEPTH = 5; // Guard against recursive loops

  while (stepsToRun.length > 0 && iteration < MAX_CHAIN_DEPTH) {
    iteration++;
    const currentStep = stepsToRun.shift();

    let stepResult = null;
    let stepError = null;

    try {
      stepResult = await dispatchAgent(currentStep.agent, currentStep.input, payload);
    } catch (err) {
      stepError = err;
      stepResult = { error: err.message, decision: 'escalate' };
      console.error(`[orchestrator] Error executing step ${currentStep.stepId} (${currentStep.agent}):`, err);
    }

    // 4. Verify → Escalate
    const escalationOutcome = await verifyAndEscalate({
      agent:   currentStep.agent,
      result:  stepResult,
      payload: { ...payload, ...currentStep.input }
    });

    if (escalationOutcome.escalated) {
      escalations.push(escalationOutcome);
    }

    executedSteps.push({
      stepId:      currentStep.stepId,
      agent:       currentStep.agent,
      description: currentStep.description,
      result:      stepResult,
      escalated:   escalationOutcome.escalated,
      escalation:  escalationOutcome.escalated ? escalationOutcome : undefined,
      error:       stepError ? stepError.message : undefined
    });

    // 5. Dynamic Chain Check (e.g. Bank Recon mismatch → Fraud Agent)
    const nextStep = getNextStep(currentStep, stepResult, payload);
    if (nextStep) {
      await logStep({
        agent:      'orchestrator',
        action:     'CHAIN_TRIGGERED',
        companyId,
        input:      {
          fromStep: currentStep.stepId,
          toAgent:  nextStep.agent,
          reason:   nextStep.chainReason
        },
        reasoning:  nextStep.chainReason,
        decision:   'info'
      });

      stepsToRun.push(nextStep);
    }
  }

  // 6. Complete and Audit Final Orchestration Result
  const hasEscalations = escalations.length > 0;
  const overallDecision = hasEscalations ? 'escalated' : 'approved';

  await logStep({
    agent:      'orchestrator',
    action:     'ORCHESTRATION_COMPLETED',
    companyId,
    input:      { eventType, totalSteps: executedSteps.length },
    reasoning:  `Orchestration completed with ${executedSteps.length} step(s). Escalations: ${escalations.length}.`,
    decision:   overallDecision,
    metadata:   {
      steps: executedSteps.map(s => ({ agent: s.agent, escalated: s.escalated })),
      escalationCount: escalations.length
    }
  });

  return {
    success:     true,
    eventType,
    steps:       executedSteps,
    escalated:   hasEscalations,
    escalations,
    completedAt: new Date()
  };
}

/**
 * Single Entry Point for business events in Talfyn AI.
 *
 * @param {string} eventType - One of: 'invoice', 'expense', 'bankTransaction', 'payment', 'fraudCheck', 'report'
 * @param {Object} payload   - Event parameters
 * @param {Object} [options] - Execution options (e.g. { sync: true })
 * @returns {Promise<Object>} Queued job status (async) or full result (sync)
 */
async function handleBusinessEvent(eventType, payload = {}, options = {}) {
  if (!SUPPORTED_EVENTS.includes(eventType)) {
    throw new Error(
      `Invalid eventType: '${eventType}'. Supported events: ${SUPPORTED_EVENTS.join(', ')}`
    );
  }

  // Synchronous Mode (for tests, CLI, or immediate-response APIs)
  if (options.sync === true) {
    return await executePipeline(eventType, payload, options);
  }

  // Asynchronous Mode (Default — BullMQ Queue)
  const queueResult = await queueService.addOrchestratorJob({
    eventType,
    payload,
    options
  });

  return {
    status:    'queued',
    eventType,
    jobId:     queueResult.jobId,
    mode:      queueResult.mode,
    message:   `Event '${eventType}' successfully queued for orchestration.`
  };
}

module.exports = {
  handleBusinessEvent,
  executePipeline,
  taskGraph: require('./taskGraph'),
  escalationManager: require('./escalationManager')
};
