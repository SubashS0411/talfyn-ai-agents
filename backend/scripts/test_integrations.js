const jwt = require('jsonwebtoken');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const axios = require('axios');

async function testIntegrations() {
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

  const client = axios.create({
    baseURL: 'http://localhost:8000',
    headers: { Authorization: `Bearer ${token}` }
  });

  console.log('--- 1. Fetching Integrations ---');
  let res = await client.get('/api/integrations');
  console.log(`Available Integrations (${res.data.length}):`);
  console.table(res.data.map(i => ({ name: i.name, status: i.status, records: i.syncedRecords })));

  console.log('\n--- 2. Connecting QuickBooks Online in Sandbox Mode ---');
  const connRes = await client.post('/api/integrations/quickbooks/connect', {
    environment: 'sandbox',
    apiKey: 'quickbooks-sandbox-placeholder',
    realmId: 'QB-REALM-882194',
    syncFrequency: 'Every 6 Hours'
  });
  console.log('Connect response:', connRes.data.message);
  console.log('Updated QB:', connRes.data.integration);

  console.log('\n--- 3. Triggering Sync on QuickBooks ---');
  const syncRes = await client.post('/api/integrations/quickbooks/sync');
  console.log('Sync response:', syncRes.data.message);
  console.log(`Total Synced Records now: ${syncRes.data.totalSyncedRecords}`);

  console.log('\n--- 4. Connecting Stripe Payments ---');
  const stripeRes = await client.post('/api/integrations/stripe/connect', {
    environment: 'sandbox',
    apiKey: 'stripe-sandbox-placeholder',
    realmId: 'STRIPE-ACCT-001',
    syncFrequency: 'Real-time Webhook Stream'
  });
  console.log('Stripe Connect response:', stripeRes.data.message);

  console.log('\n--- 5. Verifying Final State via GET /api/integrations ---');
  res = await client.get('/api/integrations');
  console.table(res.data.map(i => ({
    name: i.name,
    status: i.status,
    environment: i.environment,
    keyMasked: i.apiKeyMasked,
    records: i.syncedRecords,
    lastSync: i.lastSync ? new Date(i.lastSync).toLocaleTimeString() : 'never'
  })));

  console.log('\nIntegrations test completed successfully!');
}

testIntegrations().catch(e => {
  console.error('Test failed:', e.response?.data || e.message);
  process.exit(1);
});
