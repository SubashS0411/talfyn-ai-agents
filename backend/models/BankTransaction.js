const mongoose = require('mongoose');

const bankTransactionSchema = new mongoose.Schema({
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  description: {
    type: String,
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  type: {
    type: String, // 'credit' or 'debit'
    required: true
  },
  status: {
    type: String,
    enum: ['unmatched', 'matched', 'needs_review', 'exception'],
    default: 'unmatched'
  },
  matchedTo: {
    modelType: { type: String, enum: ['Invoice', 'Expense', 'Payment'] },
    entityId: { type: mongoose.Schema.Types.ObjectId }
  },
  aiMatchConfidence: {
    type: Number
  },
  aiMatchExplanation: {
    type: String
  }
}, { timestamps: true });

module.exports = mongoose.model('BankTransaction', bankTransactionSchema);
