const mongoose = require('mongoose');

/**
 * FraudAlert — persists findings raised by the Fraud Investigation Agent.
 * Agents write here; the FraudRisk UI page reads from this collection.
 */
const fraudAlertSchema = new mongoose.Schema({
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
  },

  // The entity that triggered the fraud alert
  entityType: {
    type: String,
    enum: ['Invoice', 'Expense', 'Payment', 'BankTransaction'],
    required: true
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },

  // Short human-readable title for the UI
  title: {
    type: String,
    required: true
  },

  // Detailed description of the anomaly
  description: {
    type: String
  },

  // Severity of this alert
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },

  // Current resolution state
  status: {
    type: String,
    enum: ['open', 'investigating', 'resolved', 'dismissed'],
    default: 'open'
  },

  // Structured evidence (Neo4j paths, anomaly scores, related transactions)
  evidence: {
    type: mongoose.Schema.Types.Mixed
  },

  // LLM confidence score (0–1)
  confidence: {
    type: Number,
    min: 0,
    max: 1
  },

  // AI-recommended next action
  aiRecommendation: {
    type: String
  },

  // User who resolved or dismissed this alert (if applicable)
  resolvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  resolvedAt: {
    type: Date
  }

}, { timestamps: true });

fraudAlertSchema.index({ companyId: 1, status: 1, createdAt: -1 });
fraudAlertSchema.index({ entityType: 1, entityId: 1 });

module.exports = mongoose.model('FraudAlert', fraudAlertSchema);
