require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Company = require('./models/Company');

async function seed() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URL);
    
    console.log('Clearing existing data...');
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
    console.log('\nDatabase successfully seeded!');
    console.log('---------------------------------');
    console.log('Super Admin Login: admin@talfyn.ai / superadmin123');
    console.log('Company Admin Login: admin@acmecorp.com / companyadmin123');

  } catch (error) {
    console.error('Seeding error:', error);
  } finally {
    mongoose.disconnect();
  }
}

seed();
