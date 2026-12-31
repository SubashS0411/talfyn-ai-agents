const mongoose = require('mongoose');

/**
 * AdminKnowledge — platform-level knowledge base items managed by Super Admin.
 * Replaces the in-memory `adminKnowledgeItems` array in admin.js.
 */
const adminKnowledgeSchema = new mongoose.Schema({
  topic: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: 'Platform-level compliance document'
  },
  articles: {
    type: Number,
    default: 1
  }
}, { timestamps: true });

module.exports = mongoose.model('AdminKnowledge', adminKnowledgeSchema);
