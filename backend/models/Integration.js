const mongoose = require('mongoose');

const integrationSchema = new mongoose.Schema({
  // Company-level integration (for /api/integrations)
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    default: null
  },
  // Unique key like 'quickbooks', 'xero', 'sap', 'stripe', 'plaid'
  key: {
    type: String,
    required: true
  },
  name: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ''
  },
  category: {
    type: String,
    default: 'Accounting & ERP'
  },
  status: {
    type: String,
    enum: ['connected', 'disconnected', 'syncing', 'error'],
    default: 'disconnected'
  },
  environment: {
    type: String,
    enum: ['sandbox', 'production'],
    default: 'sandbox'
  },
  syncedRecords: {
    type: Number,
    default: 0
  },
  apiKeyMasked: {
    type: String,
    default: null
  },
  realmId: {
    type: String,
    default: null
  },
  syncFrequency: {
    type: String,
    default: 'Every 6 Hours'
  },
  lastSync: {
    type: Date,
    default: null
  }
}, { timestamps: true });

// A company can only have one integration per key
integrationSchema.index({ companyId: 1, key: 1 }, { unique: true });

module.exports = mongoose.model('Integration', integrationSchema);
