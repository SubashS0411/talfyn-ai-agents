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
let _redisAvailable = false;

// ─── Connection Management ───────────────────────────────────────────────────

function getRedisConnection() {
  if (!_redisConnection) {
    try {
      _redisConnection = new Redis(REDIS_URL, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        retryStrategy(times) {
          if (times > 3) {
            _redisAvailable = false;
            return null; // Stop auto-reconnecting excessively if offline
          }
          return Math.min(times * 1000, 3000);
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

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Check if Redis and BullMQ are healthy and reachable.
 * @returns {Promise<boolean>}
 */
async function isHealthy() {
  if (!_redisAvailable || !_redisConnection) return false;
  try {
    const pong = await _redisConnection.ping();
    return pong === 'PONG';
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
      const job = await _queue.add('send-reminder', jobData, opts);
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
  const { logStep } = require('./auditService');
  const mongoose = require('mongoose');

  if (!paymentId || !mongoose.Types.ObjectId.isValid(paymentId)) return;

  const payment = await Payment.findById(paymentId);
  if (!payment) return;

  payment.followUpHistory.push({
    action: 'reminder_sent',
    note: `Automated follow-up #${followUpCount} dispatched`,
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
    input: { followUpCount, deliveryMode: job.data.mode || 'queue' },
    reasoning: `Dispatched follow-up reminder #${followUpCount} to ${payment.vendor}.`,
    decision: 'info'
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
 * Graceful shutdown.
 */
async function closeQueue() {
  if (_worker) {
    await _worker.close().catch(() => null);
    _worker = null;
  }
  if (_queue) {
    await _queue.close().catch(() => null);
    _queue = null;
  }
  if (_redisConnection) {
    await _redisConnection.quit().catch(() => null);
    _redisConnection = null;
  }
}

// Initialize queue instance on module load
getFollowUpQueue();

module.exports = {
  getFollowUpQueue,
  addFollowUpJob,
  startFollowUpWorker,
  registerRepeatablePaymentJob,
  isHealthy,
  closeQueue
};
