const mongoose = require('mongoose');

/**
 * AdminIntegration — platform-level third-party connectors.
 * Relabeled as Future Work / Planned to accurately reflect code capabilities.
 */
const adminIntegrationSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['Future Work', 'Planned', 'Active', 'Beta', 'Deprecated', 'Disabled'],
    default: 'Future Work'
  },
  companiesUsing: {
    type: Number,
    default: 0
  }
}, { timestamps: true });

module.exports = mongoose.model('AdminIntegration', adminIntegrationSchema);
