const mongoose = require('mongoose');

/**
 * AdminIntegration — platform-level integrations managed by Super Admin.
 * Replaces the hardcoded /api/admin/integrations endpoint.
 */
const adminIntegrationSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['Active', 'Beta', 'Deprecated', 'Disabled'],
    default: 'Active'
  },
  companiesUsing: {
    type: Number,
    default: 0
  }
}, { timestamps: true });

module.exports = mongoose.model('AdminIntegration', adminIntegrationSchema);
