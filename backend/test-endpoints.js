const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'talfyn_super_secret_key_123!';
const token = jwt.sign({ 
  id: '6ae8147dada3fcfed28390fa', 
  company_id: '6ae808bc184c3dc021587ae8',
  role: 'Admin'
}, JWT_SECRET, { expiresIn: '1h' });

async function inspectPayloads() {
  const headers = { 'Authorization': 'Bearer ' + token };
  
  const rep = await (await fetch('http://localhost:8000/api/reports', { headers })).json();
  console.log('REPORTS keys:', Object.keys(rep));
  console.log('REPORTS summary:', rep.summary);
  console.log('REPORTS topVendors count:', rep.topVendors?.length);
  console.log('REPORTS monthlyTrend count:', rep.monthlyTrend?.length);

  const frd = await (await fetch('http://localhost:8000/api/fraud-risk', { headers })).json();
  console.log('FRAUD keys:', Object.keys(frd));
  console.log('FRAUD alerts count:', frd.alerts?.length, 'metrics:', frd.metrics);

  const doc = await (await fetch('http://localhost:8000/api/documents', { headers })).json();
  console.log('DOCUMENTS isArray:', Array.isArray(doc), 'count:', doc.length, 'sample doc:', doc[0] ? { name: doc[0].name, type: doc[0].type, size: doc[0].size } : null);
}

inspectPayloads().catch(e => console.error(e));
