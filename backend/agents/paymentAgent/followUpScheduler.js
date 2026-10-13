'use strict';

/**
 * followUpScheduler.js
 *
 * Manages scheduled repeatable execution and job dispatching for the
 * Payment Follow-up Agent via BullMQ and queueService.
 */

const queueService = require('../../services/queueService');

const DEFAULT_CRON = process.env.PAYMENT_FOLLOWUP_CRON || '0 9 * * *'; // Daily at 9:00 AM

/**
 * Register the daily repeatable cron job in BullMQ.
 *
 * @param {string} [cronExpression]
 * @returns {Promise<boolean>}
 */
async function scheduleDailyPaymentFollowUp(cronExpression = DEFAULT_CRON) {
  try {
    const ok = await queueService.registerRepeatablePaymentJob(cronExpression);
    if (ok) {
      console.log(`[followUpScheduler] Registered daily payment follow-up job (${cronExpression})`);
    } else {
      console.log('[followUpScheduler] Redis offline — daily cron will run via app interval or on-demand.');
    }
    return ok;
  } catch (err) {
    console.error('[followUpScheduler] Error registering repeatable job:', err.message);
    return false;
  }
}

/**
 * Dispatch a one-off payment agent execution job to BullMQ.
 *
 * @param {Object} [options]
 * @returns {Promise<Object>}
 */
async function triggerPaymentAgentJob(options = {}) {
  const queue = queueService.getFollowUpQueue();
  const healthy = await queueService.isHealthy();

  if (healthy && queue) {
    const job = await queue.add('run-payment-agent-now', options, {
      priority: 1
    });
    return { queued: true, jobId: job.id, mode: 'bullmq' };
  }

  // If Redis is offline, run synchronously or via setImmediate
  const { runPaymentAgent } = require('./index');
  setImmediate(async () => {
    try {
      await runPaymentAgent(options);
    } catch (err) {
      console.error('[followUpScheduler] Immediate execution error:', err.message);
    }
  });

  return { queued: true, jobId: `direct-${Date.now()}`, mode: 'immediate' };
}

/**
 * Initialize the payment scheduler and start BullMQ worker on server startup.
 */
async function initPaymentScheduler() {
  try {
    queueService.startFollowUpWorker();
    await scheduleDailyPaymentFollowUp();
  } catch (err) {
    console.warn('[followUpScheduler] Scheduler initialization note:', err.message);
  }
}

/**
 * Get current scheduler health and configuration.
 */
async function getSchedulerStatus() {
  const isHealthy = await queueService.isHealthy();
  return {
    queueHealthy: isHealthy,
    cronExpression: DEFAULT_CRON,
    driver: isHealthy ? 'BullMQ (Redis)' : 'In-Memory / On-Demand'
  };
}

module.exports = {
  scheduleDailyPaymentFollowUp,
  triggerPaymentAgentJob,
  initPaymentScheduler,
  getSchedulerStatus
};
