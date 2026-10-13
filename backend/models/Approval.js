const mongoose = require('mongoose');

const approvalSchema = new mongoose.Schema({
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
  },
  requestedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  // What this approval is for
  entityType: {
    type: String,
    enum: ['Invoice', 'Expense', 'Payment', 'BankTransaction', 'FraudAlert', 'Report', 'Other'],
    required: true
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  // Display info
  title: { type: String, required: true },  // e.g. "Invoice from TechCorp - $4,250"
  amount: { type: Number },
  risk_level: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'low'
  },
  aiRecommendation: { type: String },  // AI suggested action
  reason: { type: String },            // Why approval is needed

  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'delegated', 'cancelled'],
    default: 'pending'
  },
  // Decision details
  decisionNote: { type: String },
  decisionBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  decisionAt: { type: Date }

}, { timestamps: true });

module.exports = mongoose.model('Approval', approvalSchema);
