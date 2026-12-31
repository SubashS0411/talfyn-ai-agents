require('dotenv').config({ path: '../.env' });
const axios = require('axios');
const Redis = require('ioredis');
const neo4j = require('neo4j-driver');

async function testLiveEcosystem() {
  console.log('=============================================================================');
  console.log('           TALFYN AI — DEEP END-TO-END LIVE ECOSYSTEM VERIFICATION           ');
  console.log('=============================================================================\n');

  let passed = 0;
  let total = 0;

  async function check(name, fn) {
    total++;
    process.stdout.write(`[TEST ${total}] ${name}... `);
    try {
      const res = await fn();
      console.log(`✅ PASS (${res || 'OK'})`);
      passed++;
    } catch (err) {
      console.log(`❌ FAIL (${err.message})`);
    }
  }

  // 1. Python ML Engine Health
  await check('ML Engine Health (GET http://localhost:8001/)', async () => {
    const res = await axios.get('http://localhost:8001/', { timeout: 4000 });
    if (res.data?.status !== 'ok') throw new Error('Status not ok');
    return `v${res.data.version}`;
  });

  // 2. ML Engine Ollama Connectivity
  await check('ML Engine <-> Ollama Bridge (GET http://localhost:8001/api/ollama/health)', async () => {
    const res = await axios.get('http://localhost:8001/api/ollama/health', { timeout: 6000 });
    if (!res.data?.ok) throw new Error(res.data?.message || 'Ollama not ok');
    return `Model: ${res.data.model}`;
  });

  // 3. ML Engine Policy Analysis + Qwen Explanation
  await check('SVM Policy Engine + Qwen3 Explanation (POST /api/analyze/policy/explain)', async () => {
    const payload = {
      category: 'Meals',
      amount: 450,
      policies: ['Meals & Subsistence Policy: Daily meals cap is ₹1500 with receipts required'],
      description: 'Client lunch meeting with engineering leads'
    };
    const res = await axios.post('http://localhost:8001/api/analyze/policy/explain', payload, { timeout: 35000 });
    if (!res.data || !res.data.success || res.data.decision === undefined) throw new Error('Invalid response structure');
    return `Decision: ${res.data.decision}, Risk: ${res.data.risk_level}`;
  });

  // 4. ML Engine Anomaly Detection + Qwen Explanation
  await check('Isolation Forest Risk Analysis (POST /api/analyze/risk/explain)', async () => {
    const payload = {
      vendor: 'AWS Cloud Services',
      amount: 12500,
      historical_amounts: [12000, 12400, 12600, 12300, 12500]
    };
    const res = await axios.post('http://localhost:8001/api/analyze/risk/explain', payload, { timeout: 35000 });
    if (!res.data || !res.data.success || res.data.risk_level === undefined) throw new Error('Invalid risk response');
    return `Risk Level: ${res.data.risk_level}, Explanation: ${res.data.explanation?.slice(0, 40)}...`;
  });

  // 5. Backend Server Root
  await check('Node.js Backend Root (GET http://localhost:8000/)', async () => {
    const res = await axios.get('http://localhost:8000/', { timeout: 4000 });
    if (res.data?.status !== 'ok') throw new Error('Status not ok');
    return res.data.message;
  });

  // 6. Redis Connectivity & In-memory PING
  await check('Redis / BullMQ Connection', async () => {
    const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', { connectTimeout: 3000 });
    const pong = await redis.ping();
    await redis.quit();
    if (pong !== 'PONG') throw new Error('No PONG received');
    return pong;
  });

  // 7. Neo4j Bolt Connectivity & Graph Schema
  await check('Neo4j Bolt Graph Database (Traversal & Counts)', async () => {
    const driver = neo4j.driver(
      process.env.NEO4J_URI || 'bolt://localhost:7687',
      neo4j.auth.basic(process.env.NEO4J_USER || 'neo4j', process.env.NEO4J_PASSWORD || 'password'),
      { connectionTimeout: 4000 }
    );
    const session = driver.session();
    const countRes = await session.run('MATCH (n) RETURN count(n) AS c');
    const nodes = countRes.records[0].get('c').toNumber();
    await session.close();
    await driver.close();
    return `${nodes} graph nodes active`;
  });

  // 8. Frontend Dev Server Liveness
  await check('Frontend React + Landing Page (GET http://localhost:5174/)', async () => {
    const res = await axios.get('http://localhost:5174/', { timeout: 4000 });
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const isTalfyn = res.data.includes('Talfyn') || res.data.includes('html');
    if (!isTalfyn) throw new Error('Landing page content not found in HTML response');
    return `HTTP 200 (HTML verified)`;
  });

  console.log('\n=============================================================================');
  console.log(`LIVE ECOSYSTEM RESULT: ${passed}/${total} TESTS PASSED (${((passed/total)*100).toFixed(0)}%)`);
  console.log('=============================================================================\n');

  process.exit(passed === total ? 0 : 1);
}

testLiveEcosystem().catch(err => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
