const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');

const User = require('./models/User');
const Company = require('./models/Company');

async function checkIds() {
  const uri = process.env.LOCAL_MONGO_URI || 'mongodb://127.0.0.1:27017/talfynai';
  await mongoose.connect(uri);
  const user = await User.findOne({});
  const company = await Company.findOne({});
  console.log('Sample user:', user ? { id: user._id, email: user.email, company_id: user.company_id } : null);
  console.log('Sample company:', company ? { id: company._id, name: company.name } : null);
  await mongoose.disconnect();
}

checkIds();
