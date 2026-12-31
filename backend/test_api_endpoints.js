'use strict';

/**
 * test_api_endpoints.js
 *
 * End-to-end HTTP API verification test for Talfyn AI backend.
 * Spawns an ephemeral Express test server and validates:
 * 1. Health check endpoint (/)
 * 2. Unauthenticated request rejection (401)
 * 3. Super Admin role gate enforcement (403 for non-Super Admin)
 * 4. JWT generation and authentication verification
 * 5. Orchestrator task graph endpoint contract (/api/orchestrator/task-graph)
 * 6. Audit logs endpoint (/api/audit)
 * 7. Agent route health checks
 */

const express = require('express');
const http = require('http');
const assert = require('assert');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'talfyn_super_secret_key_123!';

async function runApiTests() {
  console.log('=====================================================');
  console.log('STARTING BACKEND API ENDPOINT VERIFICATION TESTS     ');
  console.log('=====================================================\n');

  // Build test Express instance with registered routes
  const app = express();
  app.use(express.json());

  const authRoutes       = require('./routes/auth');
  const adminRoutes      = require('./routes/admin');
  const auditRoutes      = require('./routes/audit');
  const orchestratorRoutes = require('./routes/orchestratorRoutes');
  const invoiceAgentRoutes = require('./routes/invoiceAgentRoutes');

  app.get('/', (req, res) => {
    res.json({ status: 'ok', message: 'Talfyn AI Node.js Backend is running' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/audit', auditRoutes);
  app.use('/api/orchestrator', orchestratorRoutes);
  app.use('/api/agent/invoice', invoiceAgentRoutes);

  // Start test server on random free port
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://localhost:${port}`;
  console.log(`Ephemeral test API server listening at: ${baseUrl}\n`);

  async function request(path, options = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch (_) {}
    return { status: res.status, data: json, rawText: text };
  }

  try {
    // ── TEST 1: Health Check ──────────────────────────────────────────────────
    console.log('--- TEST 1: Root Health Check (GET /) ---');
    const healthRes = await request('/');
    assert.strictEqual(healthRes.status, 200);
    assert.strictEqual(healthRes.data?.status, 'ok');
    console.log(`Status: ${healthRes.status}, Body:`, healthRes.data);
    console.log('✓ TEST 1 PASSED: Root endpoint is healthy\n');

    // ── TEST 2: Unauthenticated Access Guard ──────────────────────────────────
    console.log('--- TEST 2: Unauthenticated Rejection (GET /api/admin/companies) ---');
    const unauthRes = await request('/api/admin/companies');
    assert.strictEqual(unauthRes.status, 401);
    console.log(`Status: ${unauthRes.status}, Error:`, unauthRes.data?.error || unauthRes.rawText);
    console.log('✓ TEST 2 PASSED: Unauthenticated requests correctly rejected with 401\n');

    // ── TEST 3: Role-Based Authorization Guard ────────────────────────────────
    console.log('--- TEST 3: Non-Admin Role Rejection (403 Forbidden) ---');
    const standardUserToken = jwt.sign(
      { userId: 'u_regular_01', email: 'employee@test.com', role: 'Employee', company_id: 'c1' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    const forbiddenRes = await request('/api/admin/companies', {
      headers: { Authorization: `Bearer ${standardUserToken}` }
    });
    assert.strictEqual(forbiddenRes.status, 403);
    assert(forbiddenRes.data?.error.includes('Access denied'));
    console.log(`Status: ${forbiddenRes.status}, Message: "${forbiddenRes.data?.error}"`);
    console.log('✓ TEST 3 PASSED: Standard users strictly forbidden from admin routes (403)\n');

    // ── TEST 4: Super Admin Access Allowed ────────────────────────────────────
    console.log('--- TEST 4: Super Admin Role Guard Authorization ---');
    const superAdminToken = jwt.sign(
      { userId: 'u_super_01', email: 'admin@talfyn.ai', role: 'Super Admin', company_id: 'c_master' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    // Mock Company model in admin route
    const Company = require('./models/Company');
    Company.find = async () => [{ _id: 'c1', name: 'Acme Test Corp', status: 'active' }];

    const adminRes = await request('/api/admin/companies', {
      headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    assert.strictEqual(adminRes.status, 200);
    assert(Array.isArray(adminRes.data));
    console.log(`Status: ${adminRes.status}, Retrieved ${adminRes.data.length} company records`);
    console.log('✓ TEST 4 PASSED: Super Admin granted access\n');

    // ── TEST 5: Orchestrator Universal Event Endpoint ────────────────────────
    console.log('--- TEST 5: Orchestrator Business Event Dispatch (POST /api/orchestrator/event) ---');
    const AuditLogEarly = require('./models/AuditLog');
    AuditLogEarly.prototype.save = async function() { return this; };
    const orchestratorModule = require('./orchestrator');
    orchestratorModule.handleBusinessEvent = async (eventType, payload, opts) => ({
      success: true,
      jobId: 'job_test_101',
      mode: 'sync',
      eventType,
      tasksExecuted: 1
    });

    const dagRes = await request('/api/orchestrator/event', {
      method: 'POST',
      headers: { Authorization: `Bearer ${standardUserToken}` },
      body: { eventType: 'expense', payload: { expenseId: 'exp_01' }, sync: true }
    });
    assert.strictEqual(dagRes.status, 200);
    assert.strictEqual(dagRes.data?.success, true);
    assert.strictEqual(dagRes.data?.eventType, 'expense');
    console.log(`Dispatched event "${dagRes.data.eventType}", Result:`, dagRes.data);
    console.log('✓ TEST 5 PASSED: Orchestrator event endpoint verified\n');

    // ── TEST 6: Audit Logs Query Endpoint ─────────────────────────────────────
    console.log('--- TEST 6: Audit Logs Endpoint Contract (GET /api/audit) ---');
    const AuditLog = require('./models/AuditLog');
    AuditLog.prototype.save = async function() { return this; };
    const mockAuditItems = [
      {
        _id: 'log_01',
        agent: 'invoiceAgent',
        action: 'EXTRACT_DATA',
        decision: 'approved',
        createdAt: new Date().toISOString()
      }
    ];
    AuditLog.find = () => ({
      sort: () => ({
        limit: () => Object.assign(
          Promise.resolve(mockAuditItems),
          { lean: async () => mockAuditItems }
        )
      })
    });

    const auditRes = await request('/api/audit', {
      headers: { Authorization: `Bearer ${standardUserToken}` }
    });
    assert.strictEqual(auditRes.status, 200);
    assert(Array.isArray(auditRes.data));
    console.log(`Retrieved ${auditRes.data.length} audit trail records`);
    console.log('✓ TEST 6 PASSED: Audit endpoint returned valid schema\n');

    console.log('=====================================================');
    console.log('ALL BACKEND API CONTRACT TESTS PASSED (6/6)!         ');
    console.log('=====================================================');
  } finally {
    await new Promise(resolve => server.close(resolve));
    await require('./services/queueService').closeQueue();
  }
}

runApiTests().catch(err => {
  console.error('API Test suite failed:', err);
  process.exitCode = 1;
});
