'use strict';

/**
 * services/queueService.js
 *
 * BullMQ queue setup for asynchronous agent tasks, payment reminders,
 * retry handling, and repeatable cron jobs.
 *
 * Configuration:
 *   REDIS_URL   (default: redis://localhost:6379)
 *
 * Resilience:
 *   If Redis is temporarily unavailable or offline, jobs execute via
 *   an in-memory fallback dispatcher so API endpoints and business logic
 *   remain 100% functional without throwing unhandled exceptions.
 */

const { Queue, Worker, QueueEvents } = require('bullmq');
const Redis = require('ioredis');

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

let _redisConnection = null;
let _queue = null;
let _worker = null;
let _orchestratorQueue = null;
let _orchestratorWorker = null;
let _orchestratorProcessor = null;
let _redisAvailable = false;

function withTimeout(promise, timeoutMs, operation) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${operation} timed out after ${timeoutMs}ms`)), timeoutMs);
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// ─── Connection Management ───────────────────────────────────────────────────

function getRedisConnection() {
  if (!_redisConnection || _redisConnection.status === 'end') {
    try {
      _redisConnection = new Redis(REDIS_URL, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        retryStrategy(times) {
          return Math.min(times * 1000, 5000);
        }
      });

      _redisConnection.on('connect', () => {
        _redisAvailable = true;
      });

      _redisConnection.on('error', (err) => {
        _redisAvailable = false;
        // Suppress noisy logs when Redis container is not running
        if (err.code !== 'ECONNREFUSED') {
          console.warn('[queueService] Redis connection error:', err.message);
        }
      });
    } catch (err) {
      _redisAvailable = false;
      console.warn('[queueService] Failed to initialize Redis client:', err.message);
    }
  }
  return _redisConnection;
}

// ─── BullMQ Queue ─────────────────────────────────────────────────────────────

function getFollowUpQueue() {
  if (!_queue) {
    try {
      const connection = getRedisConnection();
      _queue = new Queue('payment-follow-up', {
        connection,
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 5000
          },
          removeOnComplete: true,
          removeOnFail: 100
        }
      });

      _queue.on('error', () => {
        _redisAvailable = false;
      });
    } catch (err) {
      console.warn('[queueService] Failed to initialize BullMQ queue:', err.message);
    }
  }
  return _queue;
}

function getOrchestratorQueue() {
  if (!_orchestratorQueue) {
    try {
      const connection = getRedisConnection();
      _orchestratorQueue = new Queue('orchestrator-events', {
        connection,
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 3000
          },
          removeOnComplete: true,
          removeOnFail: 100
        }
      });

      _orchestratorQueue.on('error', () => {
        _redisAvailable = false;
      });
    } catch (err) {
      console.warn('[queueService] Failed to initialize BullMQ orchestrator queue:', err.message);
    }
  }
  return _orchestratorQueue;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Check if Redis and BullMQ are healthy and reachable.
 * @returns {Promise<boolean>}
 */
async function isHealthy() {
  try {
    const conn = getRedisConnection();
    if (!conn) return false;
    const pong = await withTimeout(conn.ping(), 1000, 'Redis health check');
    _redisAvailable = (pong === 'PONG');
    return _redisAvailable;
  } catch {
    _redisAvailable = false;
    return false;
  }
}

/**
 * Add a payment follow-up job to the queue.
 * Falls back to asynchronous in-process dispatch if Redis is offline.
 *
 * @param {Object} jobData
 * @param {string} jobData.paymentId
 * @param {string} jobData.vendor
 * @param {number} jobData.amount
 * @param {string} jobData.draftMessage
 * @param {number} jobData.followUpCount
 * @param {Object} [opts]
 * @returns {Promise<Object>}
 */
async function addFollowUpJob(jobData, opts = {}) {
  const healthy = await isHealthy();
  if (healthy && _queue) {
    try {
      const job = await withTimeout(_queue.add('send-reminder', jobData, opts), 2000, 'BullMQ job enqueue');
      return { queued: true, jobId: job.id, mode: 'bullmq' };
    } catch (err) {
      console.warn('[queueService] BullMQ add job failed, using fallback:', err.message);
    }
  }

  // Graceful in-memory fallback when Redis is offline
  setImmediate(async () => {
    try {
      await processFollowUpJob({ data: jobData });
    } catch (err) {
      console.error('[queueService] Fallback dispatch failed:', err.message);
    }
  });

  return { queued: true, jobId: `fallback-${Date.now()}`, mode: 'fallback' };
}

/**
 * Internal processor for follow-up delivery.
 * Appends to Payment followUpHistory and logs an audit trail.
 */
async function processFollowUpJob(job) {
  const { paymentId, draftMessage, followUpCount } = job.data;
  const Payment = require('../models/Payment');
  const Company = require('../models/Company');
  const { logStep } = require('./auditService');
  const emailService = require('./emailService');
  const mongoose = require('mongoose');

  if (!paymentId || !mongoose.Types.ObjectId.isValid(paymentId)) return;

  const payment = await Payment.findById(paymentId);
  if (!payment) return;

  const company = payment.companyId ? await Company.findById(payment.companyId) : null;
  const companyName = company?.name || 'Talfyn AI';

  const diff = Date.now() - new Date(payment.dueDate).getTime();
  const daysOverdue = Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
  const vendorEmail = `${payment.vendor.toLowerCase().replace(/[^a-z0-9]/g, '')}@example.com`;

  // Dispatch real automated email
  const emailResult = await emailService.sendPaymentReminderEmail({
    to: vendorEmail,
    vendorName: payment.vendor,
    amount: payment.amount,
    dueDate: payment.dueDate,
    daysOverdue,
    draftMessage,
    attemptNumber: followUpCount,
    companyName
  });

  const deliveryNote = emailResult.success
    ? `Automated reminder #${followUpCount} emailed to ${vendorEmail}${emailResult.previewUrl ? ` (Preview: ${emailResult.previewUrl})` : ''}`
    : `Automated reminder #${followUpCount} queued (delivery: ${emailResult.error || 'pending'})`;

  payment.followUpHistory.push({
    action: 'reminder_sent',
    note: deliveryNote,
    draftMessage,
    performedAt: new Date()
  });

  await payment.save();

  await logStep({
    agent: 'paymentAgent',
    action: 'REMINDER_DISPATCHED',
    companyId: payment.companyId,
    entityType: 'Payment',
    entityId: payment._id,
    input: { followUpCount, deliveryMode: job.data.mode || 'queue', emailSent: emailResult.success },
    reasoning: `Dispatched automated email follow-up reminder #${followUpCount} to ${payment.vendor} (${vendorEmail}).`,
    decision: 'info',
    metadata: { previewUrl: emailResult.previewUrl, messageId: emailResult.messageId }
  });
}

/**
 * Start the BullMQ Worker to process queued reminder dispatches.
 */
function startFollowUpWorker() {
  if (_worker) return _worker;

  try {
    const connection = getRedisConnection();
    _worker = new Worker('payment-follow-up', async (job) => {
      await processFollowUpJob(job);
    }, {
      connection,
      concurrency: 5
    });

    _worker.on('failed', (job, err) => {
      console.error(`[queueService] Job ${job?.id} failed:`, err.message);
    });

    _worker.on('error', () => {
      // Suppress noisy logs when Redis is offline
    });

    return _worker;
  } catch (err) {
    console.warn('[queueService] Could not start BullMQ worker:', err.message);
    return null;
  }
}

/**
 * Register a repeatable daily cron job to run the Payment Follow-up Agent.
 *
 * @param {string} [cronExpression='0 9 * * *']
 * @returns {Promise<boolean>}
 */
async function registerRepeatablePaymentJob(cronExpression = '0 9 * * *') {
  const healthy = await isHealthy();
  if (!healthy || !_queue) return false;

  try {
    // Add repeatable job to BullMQ
    await _queue.add(
      'daily-overdue-scan',
      { scheduled: true },
      {
        repeat: {
          pattern: cronExpression
        },
        jobId: 'daily-payment-follow-up'
      }
    );
    return true;
  } catch (err) {
    console.warn('[queueService] Failed to register repeatable job:', err.message);
    return false;
  }
}

/**
 * Add a business event job to the orchestrator queue.
 * Falls back to asynchronous in-process dispatch if Redis is offline.
 *
 * @param {Object} jobData - { eventType, payload, options }
 * @param {Object} [opts]
 * @returns {Promise<Object>}
 */
async function addOrchestratorJob(jobData, opts = {}) {
  const healthy = await isHealthy();
  if (healthy) {
    const queue = getOrchestratorQueue();
    if (queue) {
      try {
        const job = await queue.add(jobData.eventType || 'event', jobData, opts);
        return { queued: true, jobId: job.id, mode: 'bullmq' };
      } catch (err) {
        console.warn('[queueService] BullMQ add orchestrator job failed, using fallback:', err.message);
      }
    }
  }

  // Graceful in-memory fallback when Redis is offline
  setImmediate(async () => {
    try {
      if (_orchestratorProcessor) {
        await _orchestratorProcessor({ data: jobData });
      } else {
        const { executePipeline } = require('../orchestrator');
        await executePipeline(jobData.eventType, jobData.payload, jobData.options);
      }
    } catch (err) {
      console.error('[queueService] Orchestrator fallback dispatch failed:', err.message);
    }
  });

  return { queued: true, jobId: `fallback-${Date.now()}`, mode: 'fallback' };
}

/**
 * Start the BullMQ Worker to process queued orchestrator events.
 *
 * @param {Function} [customProcessor]
 */
function startOrchestratorWorker(customProcessor) {
  if (customProcessor) {
    _orchestratorProcessor = customProcessor;
  } else if (!_orchestratorProcessor) {
    _orchestratorProcessor = async (job) => {
      const { executePipeline } = require('../orchestrator');
      return await executePipeline(job.data.eventType, job.data.payload, job.data.options);
    };
  }

  if (_orchestratorWorker) return _orchestratorWorker;

  try {
    const connection = getRedisConnection();
    _orchestratorWorker = new Worker('orchestrator-events', async (job) => {
      return await _orchestratorProcessor(job);
    }, {
      connection,
      concurrency: 5
    });

    _orchestratorWorker.on('failed', (job, err) => {
      console.error(`[queueService] Orchestrator Job ${job?.id} failed:`, err.message);
    });

    _orchestratorWorker.on('error', () => {
      // Suppress noisy logs when Redis is offline
    });

    return _orchestratorWorker;
  } catch (err) {
    console.warn('[queueService] Could not start BullMQ orchestrator worker:', err.message);
    return null;
  }
}

/**
 * Graceful shutdown.
 */
async function closeQueue() {
  if (_worker) {
    await withTimeout(_worker.close(), 1000, 'Payment worker shutdown').catch(() => null);
    _worker = null;
  }
  if (_orchestratorWorker) {
    await withTimeout(_orchestratorWorker.close(), 1000, 'Orchestrator worker shutdown').catch(() => null);
    _orchestratorWorker = null;
  }
  if (_queue) {
    await withTimeout(_queue.close(), 1000, 'Payment queue shutdown').catch(() => null);
    _queue = null;
  }
  if (_orchestratorQueue) {
    await withTimeout(_orchestratorQueue.close(), 1000, 'Orchestrator queue shutdown').catch(() => null);
    _orchestratorQueue = null;
  }
  if (_redisConnection) {
    const connection = _redisConnection;
    await withTimeout(connection.quit(), 1000, 'Redis connection shutdown').catch(() => connection.disconnect());
    _redisConnection = null;
  }
}

// Initialize queue instances on module load
getFollowUpQueue();
getOrchestratorQueue();

module.exports = {
  getFollowUpQueue,
  addFollowUpJob,
  startFollowUpWorker,
  registerRepeatablePaymentJob,
  getOrchestratorQueue,
  addOrchestratorJob,
  startOrchestratorWorker,
  isHealthy,
  closeQueue
};
