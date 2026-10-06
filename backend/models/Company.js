const mongoose = require('mongoose');

const companySchema = new mongoose.Schema({
  name: { type: String, required: true },
  companyIdString: { type: String, unique: true },
  max_employees: { type: Number, required: true, default: 10 },
  status: { type: String, default: 'active' }
}, { timestamps: true });

module.exports = mongoose.model('Company', companySchema);
