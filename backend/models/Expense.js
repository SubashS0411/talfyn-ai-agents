const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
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
  policyCheck: {
    violations: [String],
    confidence: Number,
    explanation: String
  }
}, { timestamps: true });

module.exports = mongoose.model('Expense', expenseSchema);
