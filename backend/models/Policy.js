const mongoose = require('mongoose');

const policySchema = new mongoose.Schema({
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
  },
  name: {
    type: String,
    required: true
  },
  content: {
    type: String,
    required: true
  },
  category: {
    type: String,
    default: 'General'
  },
  status: {
    type: String,
    enum: ['active', 'paused', 'stopped'],
    default: 'active'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isBenefitPlan: {
    type: Boolean,
    default: false
  },
  benefitDetails: {
    planCode: { type: String },
    allowance: { type: Number },
    frequency: { type: String, default: 'Annual' },
    coverage: { type: String },
    eligibility: { type: String },
    claimProcess: { type: String }
  }
}, { timestamps: true });

policySchema.pre('save', function () {
  if (this.status) {
    this.isActive = (this.status === 'active');
  }
});

module.exports = mongoose.model('Policy', policySchema);
