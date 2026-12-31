'use strict';

const mongoose = require('mongoose');

/**
 * FraudAlert — persists findings raised by the Fraud Investigation Agent.
 *
 * Specific required fields:
 *   - relatedTransactionId: ObjectId reference to the investigated transaction
 *   - riskScore: 0 to 100 anomaly score
 *   - status: 'open' | 'investigating' | 'resolved' | 'dismissed'
 *   - evidence: Array of evidence records (Neo4j graph paths, velocity, indicators)
 *   - recommendation: Actionable recommendation for human finance reviewers
 *   - createdAt: Timestamps
 */
const fraudAlertSchema = new mongoose.Schema({
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
  },

  // Direct reference to the investigated transaction
  relatedTransactionId: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },

  // The model type of the investigated transaction
  entityType: {
    type: String,
    enum: ['Invoice', 'Expense', 'Payment', 'BankTransaction'],
    default: 'BankTransaction'
  },
  entityId: {
    type: mongoose.Schema.Types.Mixed
  },

  // Normalized anomaly risk score (0 to 100)
  riskScore: {
    type: Number,
    required: true,
    min: 0,
    max: 100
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

  // Severity of this alert based on riskScore
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },

  // Resolution state
  status: {
    type: String,
    enum: ['open', 'investigating', 'resolved', 'dismissed', 'escalated'],
    default: 'open'
  },

  // Array of supporting evidence items
  evidence: [{
    type: mongoose.Schema.Types.Mixed
  }],

  // Actionable recommendation produced by AI
  recommendation: {
    type: String,
    required: true
  },
  aiRecommendation: {
    type: String
  },

  // LLM confidence score (0–1)
  confidence: {
    type: Number,
    min: 0,
    max: 1,
    default: 0.8
  },

  resolvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  resolvedAt: {
    type: Date
  }

}, { timestamps: true });

// Pre-save hook: ensure entityId mirrors relatedTransactionId if not set
fraudAlertSchema.pre('save', function() {
  if (!this.entityId && this.relatedTransactionId) {
    this.entityId = this.relatedTransactionId;
  }
  if (!this.aiRecommendation && this.recommendation) {
    this.aiRecommendation = this.recommendation;
  }
});

fraudAlertSchema.index({ companyId: 1, status: 1, createdAt: -1 });
fraudAlertSchema.index({ relatedTransactionId: 1 });
fraudAlertSchema.index({ entityType: 1, entityId: 1 });

module.exports = mongoose.model('FraudAlert', fraudAlertSchema);
