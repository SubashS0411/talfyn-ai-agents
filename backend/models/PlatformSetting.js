const mongoose = require('mongoose');

/**
 * PlatformSetting — singleton document for Super Admin platform settings.
 * Replaces the hardcoded /api/admin/settings endpoint.
 */
const platformSettingSchema = new mongoose.Schema({
  maintenanceMode: {
    type: Boolean,
    default: false
  },
  globalAlert: {
    type: String,
    default: ''
  },
  maxUploadSizeMB: {
    type: Number,
    default: 10
  },
  aiConfidenceThreshold: {
    type: Number,
    default: 0.85
  }
}, { timestamps: true });

module.exports = mongoose.model('PlatformSetting', platformSettingSchema);
