const mongoose = require('mongoose');

const integrationSchema = new mongoose.Schema({
  // Company-level integration (for /api/integrations)
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    default: null
  },
  // Unique key like 'quickbooks', 'xero', 'sap'
  key: {
    type: String,
    required: true
  },
  name: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['future_work', 'planned', 'connected', 'disconnected'],
    default: 'future_work'
  },
  lastSync: {
    type: Date,
    default: null
  }
}, { timestamps: true });

// A company can only have one integration per key
integrationSchema.index({ companyId: 1, key: 1 }, { unique: true });

module.exports = mongoose.model('Integration', integrationSchema);
