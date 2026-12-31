const mongoose = require('mongoose');

const invoiceSchema = new mongoose.Schema({
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  source: {
    type: String,
    enum: ['upload', 'email', 'n8n', 'api'],
    default: 'upload'
  },
  emailMetadata: {
    from: String,
    to: String,
    subject: String,
    messageId: String,
    receivedAt: Date
  },
  fileName: {
    type: String,
    required: true
  },
  fileUrl: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'needs_review', 'approved', 'rejected', 'escalated'],
    default: 'processing'
  },
  risk_level: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'low'
  },
  riskAlertStatus: {
    type: String,
    enum: ['active', 'dismissed', 'escalated'],
    default: 'active'
  },
  extractedData: {
    vendor: String,
    invoiceNumber: String,
    amount: Number,
    subtotal: Number,
    taxAmount: Number,
    grandTotal: Number,
    date: Date,
    poNumber: String,
    confidence: Number,
    rawText: String
  },
  findings: [{
    title: String,
    description: String,
    severity: String
  }],
  aiRecommendation: {
    action: String,
    reason: String
  },
  explanation: String,
  detailedAnalysis: String
}, { timestamps: true });

module.exports = mongoose.model('Invoice', invoiceSchema);
