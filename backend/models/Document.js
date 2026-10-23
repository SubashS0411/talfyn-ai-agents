const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema({
  companyId: {
    type: String, // Company ObjectId string or 'all'
    required: true
  },
  name: {
    type: String,
    required: true
  },
  type: {
    type: String, // 'pdf', 'docx', 'xlsx', 'csv', 'txt', etc.
    default: 'pdf'
  },
  category: {
    type: String,
    enum: ['Invoices', 'Receipts', 'Contracts', 'Bank Statements', 'Policies', 'Reports', 'Corporate Documents', 'Other'],
    default: 'Corporate Documents'
  },
  size: {
    type: String,
    default: '1.0 MB'
  },
  fileUrl: {
    type: String
  },
  uploadedBy: {
    type: String,
    default: 'Company User'
  },
  archived: {
    type: Boolean,
    default: false
  },
  date: {
    type: Date,
    default: Date.now
  },
  data: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  extractedData: {
    type: mongoose.Schema.Types.Mixed
  },
  notes: {
    type: String
  },
  status: {
    type: String,
    default: 'verified'
  }
}, { timestamps: true });

module.exports = mongoose.model('Document', documentSchema);
