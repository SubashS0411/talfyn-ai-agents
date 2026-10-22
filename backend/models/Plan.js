const mongoose = require('mongoose');

/**
 * Plan — subscription plans managed by Super Admin.
 * Replaces the hardcoded /api/admin/plans endpoint.
 */
const planSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  price: {
    type: Number,
    required: true
  },
  subscribers: {
    type: Number,
    default: 0
  },
  features: {
    type: [String],
    default: []
  }
}, { timestamps: true });

module.exports = mongoose.model('Plan', planSchema);
