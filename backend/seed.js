const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Company = require('./models/Company');

async function seed() {
  try {
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URL || process.env.ATLAS_MONGO_URI || 'mongodb://127.0.0.1:27017/talfynai';
    console.log(`Connecting to MongoDB at: ${mongoUri.includes('mongodb.net') ? 'Atlas Cloud' : mongoUri}...`);
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    
    console.log('Clearing existing user & company records...');
    await User.deleteMany({});
    await Company.deleteMany({});
    
    const adminPassword = await bcrypt.hash('superadmin123', 10);
    const companyAdminPassword = await bcrypt.hash('companyadmin123', 10);

    const superAdmin = new User({
      email: 'admin@talfyn.ai',
      name: 'Talfyn Super Admin',
      password_hash: adminPassword,
      role: 'Super Admin',
      company_id: null
    });

    const acmeCorp = new Company({
      name: 'Acme Corp',
      max_employees: 5
    });
    await acmeCorp.save();

    const companyAdmin = new User({
      email: 'admin@acmecorp.com',
      name: 'Acme Admin',
      password_hash: companyAdminPassword,
      role: 'Company Admin',
      company_id: acmeCorp._id
    });

    await User.insertMany([superAdmin, companyAdmin]);
    console.log('\n Database successfully seeded!');
    console.log('---------------------------------');
    console.log('Super Admin Login:   admin@talfyn.ai   / superadmin123');
    console.log('Company Admin Login: admin@acmecorp.com / companyadmin123');
    console.log('---------------------------------\n');
    process.exit(0);

  } catch (error) {
    console.error('Seeding error:', error.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

seed();
