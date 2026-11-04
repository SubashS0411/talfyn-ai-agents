const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Company = require('../models/Company');

async function syncEmployees() {
  const targets = [];
  if (process.env.ATLAS_MONGO_URI) targets.push(process.env.ATLAS_MONGO_URI);
  if (process.env.MONGO_URI) targets.push(process.env.MONGO_URI);
  if (process.env.MONGODB_URL) targets.push(process.env.MONGODB_URL);
  targets.push('mongodb://127.0.0.1:27017/talfynai');

  let connected = false;
  for (const uri of targets) {
    try {
      console.log(`Attempting connection to ${uri.replace(/\/\/.*@/, '//<credentials>@')}...`);
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      console.log('Connected to MongoDB successfully!');
      connected = true;
      break;
    } catch (err) {
      console.warn(`Connection failed for URI, trying next...`);
    }
  }

  if (!connected) {
    console.error('Could not connect to any MongoDB endpoint.');
    process.exit(1);
  }

  try {
    const acme = await Company.findOne({ name: 'Acme Corp' }) || await Company.findOne();
    if (!acme) {
      console.error('Acme Corp not found');
      process.exit(1);
    }
    console.log('Target Company:', acme.name, acme._id.toString());

    const empPasswordHash = await bcrypt.hash('employee123', 10);

    const employees = [
      { name: 'Bodhi', email: 'bodhi@acmecorp.com', employeeId: 'EMP-1042', role: 'Finance Manager', phone: '+1 415-555-8932' },
      { name: 'Swetha', email: 'swetha@acmecorp.com', employeeId: 'EMP-1015', role: 'Auditor', phone: '+1 415-555-4421' },
      { name: 'Kantha', email: 'kantha@acmecorp.com', employeeId: 'EMP-1088', role: 'Operations Lead', phone: '+1 415-555-7182' },
      { name: 'Roddy', email: 'roddy@acmecorp.com', employeeId: 'EMP-1055', role: 'Senior Engineer', phone: '+1 415-555-9011' },
      { name: 'Mathew', email: 'mathew@acmecorp.com', employeeId: 'EMP-1066', role: 'Product Specialist', phone: '+1 415-555-9022' },
      { name: 'Dileep', email: 'dileep@acmecorp.com', employeeId: 'EMP-1077', role: 'Business Analyst', phone: '+1 415-555-9033' },
    ];

    // Remove legacy placeholder employee emails
    const legacyEmails = ['sarah.jenkins@acmecorp.com', 'dave.miller@acmecorp.com', 'alex.rivera@acmecorp.com'];
    for (const le of legacyEmails) {
      const del = await User.deleteMany({ email: le });
      if (del.deletedCount > 0) {
        console.log(`Cleaned up legacy account: ${le}`);
      }
    }

    for (const emp of employees) {
      const existing = await User.findOne({ 
        $or: [
          { email: emp.email }, 
          { employeeId: emp.employeeId },
          { name: emp.name }
        ] 
      });
      if (existing) {
        existing.name = emp.name;
        existing.email = emp.email;
        existing.employeeId = emp.employeeId;
        existing.role = emp.role;
        existing.phone = emp.phone;
        existing.company_id = acme._id.toString();
        existing.status = 'active';
        await existing.save();
        console.log(`✓ Updated user: ${emp.name} (${emp.employeeId}, ${emp.role})`);
      } else {
        await User.create({
          ...emp,
          company_id: acme._id.toString(),
          password_hash: empPasswordHash,
          status: 'active'
        });
        console.log(`✓ Created user: ${emp.name} (${emp.employeeId}, ${emp.role})`);
      }
    }

    // Keep admin Alex Vance intact
    const admin = await User.findOne({ email: 'admin@acmecorp.com' });
    if (admin) {
      console.log(`✓ Verified Company Admin intact: ${admin.name} (${admin.email}, ${admin.employeeId})`);
    }

    const allUsers = await User.find({ company_id: acme._id.toString() }).select('name email employeeId role status');
    console.log('\n--- Active Acme Corp Team ---');
    console.table(allUsers.map(u => ({ id: u._id.toString(), name: u.name, email: u.email, employeeId: u.employeeId, role: u.role, status: u.status })));

    await mongoose.disconnect();
    console.log('Employee sync successfully completed!');
  } catch (err) {
    console.error('Error syncing employees:', err);
    process.exit(1);
  }
}

syncEmployees();
