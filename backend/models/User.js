const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  employeeId: { type: String, default: null },
  phone: { type: String },
  password_hash: { type: String, required: true },
  role: { type: String, default: 'Employee' },
  company_id: { type: String, default: null },
  status: { type: String, default: 'active' }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
