const jwt = require('jsonwebtoken');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const axios = require('axios');

async function testAll() {
  const token = jwt.sign(
    {
      sub: 'admin@acmecorp.com',
      email: 'admin@acmecorp.com',
      role: 'Company Admin',
      company_id: '6ae808bc184c3dc021587ae7'
    },
    process.env.JWT_SECRET || 'your_super_secret_jwt_key_here',
    { expiresIn: '1h' }
  );

  console.log('--- 1. Testing /api/company/employees ---');
  const empRes = await axios.get('http://localhost:8000/api/company/employees', {
    headers: { Authorization: `Bearer ${token}` }
  });
  console.log(`Total employees returned: ${empRes.data.employees.length}`);
  console.table(empRes.data.employees.map(e => ({ name: e.name, email: e.email, employeeId: e.employeeId, role: e.role })));

  console.log('\n--- 2. Testing /api/benefits-utilized ---');
  const benRes = await axios.get('http://localhost:8000/api/benefits-utilized', {
    headers: { Authorization: `Bearer ${token}` }
  });
  console.log(`Total employee claimants: ${benRes.data.employeeUtilization?.length || 0}`);
  console.table(benRes.data.employeeUtilization?.slice(0, 6).map(e => ({ name: e.name, employeeId: e.employeeId, utilized: e.utilized, rate: e.utilizationRate })));

  console.log('\n--- 3. Testing /api/escalations ---');
  const escRes = await axios.get('http://localhost:8000/api/escalations', {
    headers: { Authorization: `Bearer ${token}` }
  });
  console.log(`Escalation Counts:`, escRes.data.counts);
  console.log(`Total Escalated items: ${escRes.data.items?.length}`);
  if (escRes.data.items?.length > 0) {
    console.table(escRes.data.items.slice(0, 5).map(i => ({
      title: i.title.slice(0, 35),
      employee: `${i.employeeName} (${i.employeeId})`,
      amount: `₹${i.amount}`,
      risk: i.risk_level,
      reasons: i.reasons?.[0]?.slice(0, 40)
    })));
  }

  console.log('\nAll tests completed successfully!');
}

testAll().catch(e => {
  console.error('Test error:', e.response?.data || e.message);
  process.exit(1);
});
