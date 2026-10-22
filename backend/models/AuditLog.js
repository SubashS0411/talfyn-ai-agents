const mongoose = require('mongoose');

/**
 * AuditLog — persists every agent step: input, reasoning, decision, confidence.
 * Written by services/auditService.js; queried by routes/audit.js for the Audit Trail UI.
 */
const auditLogSchema = new mongoose.Schema({
  // Which company's data this log relates to (for strict tenant isolation)
  companyId: {
    type: String,
    // Accept both ObjectId string and plain identifier for test flexibility
    required: false
  },

  // Which agent/service produced this log entry
  agent: {
    type: String,
    required: true,
    enum: [
      'invoiceAgent',
      'expenseAgent',
      'bankReconAgent',
      'paymentAgent',
      'fraudAgent',
      'reportingAgent',
      'orchestrator',
      'system'
    ]
  },

  // The entity this action was performed on (optional but recommended)
  entityType: {
    type: String,
    enum: ['Invoice', 'Expense', 'Payment', 'BankTransaction', 'FraudAlert', 'Report', 'Other']
  },
  entityId: {
    type: String,
    required: false
  },

  // What happened at this step
  action: {
    type: String,
    required: true  // e.g. 'EXTRACT_DATA', 'VALIDATE_PO', 'ESCALATE', 'APPROVE'
  },

  // Structured input that triggered the action
  input: {
    type: mongoose.Schema.Types.Mixed
  },

  // LLM / rule-based reasoning text
  reasoning: {
    type: String
  },

  // Final outcome at this step
  decision: {
    type: String,
    enum: ['approved', 'corrected', 'flagged', 'escalated', 'info', 'error']
  },

  // Confidence score (0–1) if produced by LLM
  confidence: {
    type: Number,
    min: 0,
    max: 1
  },

  // Any additional metadata the agent wants to attach
  metadata: {
    type: mongoose.Schema.Types.Mixed
  }

}, { timestamps: true });

// Index for fast per-entity and per-company queries
auditLogSchema.index({ companyId: 1, createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
