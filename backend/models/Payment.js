const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
  },
  invoiceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Invoice'
  },
  vendor: { type: String, required: true },
  amount: { type: Number, required: true },
  dueDate: { type: Date, required: true },
  status: {
    type: String,
    enum: ['upcoming', 'due', 'overdue', 'disputed', 'completed', 'follow_up'],
    default: 'upcoming'
  },
  // AI Payment Follow-up Agent fields
  aiFollowUpRecommendation: { type: String },
  followUpCount: { type: Number, default: 0 },
  lastFollowUpDate: { type: Date },
  lastDraftMessage: { type: String },
  followUpHistory: [{
    action: String,      // 'reminder_sent', 'contacted', 'disputed', 'escalated'
    note: String,
    draftMessage: String,
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    performedAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

module.exports = mongoose.model('Payment', paymentSchema);
