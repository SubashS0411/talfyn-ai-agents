const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  companyId: {
    type: String,
    required: false
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  employeeId: {
    type: String,
    required: false
  },
  employeeName: {
    type: String,
    required: false
  },
  category: {
    type: String,
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  receiptUrl: {
    type: String, // Path or URL to uploaded receipt
    required: false
  },
  receiptFileName: {
    type: String,
    required: false
  },
  receiptExtractedAmount: {
    type: Number,
    required: false
  },
  receiptVerified: {
    type: Boolean,
    default: false
  },
  isBenefitClaim: {
    type: Boolean,
    default: false
  },
  description: {
    type: String,
    required: false
  },
  planCode: {
    type: String,
    required: false
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'needs_review', 'approved', 'rejected', 'escalated'],
    default: 'pending'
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
  policyCheck: {
    violations: [String],
    confidence: Number,
    explanation: String
  }
}, { timestamps: true });

module.exports = mongoose.model('Expense', expenseSchema);
