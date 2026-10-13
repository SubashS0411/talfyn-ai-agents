const AuditLog = require('../models/AuditLog');

/**
 * auditService — thin wrapper that persists every agent step as an AuditLog document.
 *
 * Usage inside any agent:
 *   const { logStep } = require('../services/auditService');
 *   await logStep({ agent, companyId, entityType, entityId, action, input, reasoning, decision, confidence, metadata });
 *
 * All fields except { agent, action } are optional so agents can call this as
 * verbosely or as sparingly as makes sense for each step.
 */

/**
 * Persist a single agent step to the audit log.
 *
 * @param {Object} params
 * @param {string}  params.agent       - Agent identifier (must match AuditLog enum)
 * @param {string}  params.action      - Short action name, e.g. 'EXTRACT_DATA'
 * @param {*}       [params.companyId] - Mongoose ObjectId of the company
 * @param {string}  [params.entityType]
 * @param {*}       [params.entityId]
 * @param {*}       [params.input]     - Raw input that triggered the action
 * @param {string}  [params.reasoning] - LLM or rule-based reasoning text
 * @param {string}  [params.decision]  - Must match AuditLog decision enum
 * @param {number}  [params.confidence]- 0–1 confidence score
 * @param {*}       [params.metadata]  - Any extra structured data
 * @returns {Promise<import('../models/AuditLog').default>}
 */
async function logStep({
  agent,
  action,
  companyId,
  entityType,
  entityId,
  input,
  reasoning,
  decision,
  confidence,
  metadata
}) {
  try {
    const entry = new AuditLog({
      agent,
      action,
      companyId: companyId || undefined,
      entityType: entityType || undefined,
      entityId: entityId || undefined,
      input,
      reasoning,
      decision,
      confidence,
      metadata
    });
    await entry.save();
    return entry;
  } catch (err) {
    // Audit logging must never crash the main agent flow
    console.error(`[auditService] Failed to write audit log (agent=${agent}, action=${action}):`, err.message);
    return null;
  }
}

module.exports = { logStep };
