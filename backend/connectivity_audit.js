require('dotenv').config({ path: '../.env' });
const http = require('http');
const https = require('https');
const mongoose = require('mongoose');
const Redis = require('ioredis');
const neo4j = require('neo4j-driver');
const axios = require('axios');

async function checkUrl(url, timeoutMs = 3000) {
  const start = Date.now();
  try {
    const res = await axios.get(url, { timeout: timeoutMs });
    return { ok: true, status: res.status, data: res.data, elapsedMs: Date.now() - start };
  } catch (err) {
    return { ok: false, error: err.code || err.message, elapsedMs: Date.now() - start };
  }
}

async function runAudit() {
  console.log('=============================================================================');
  console.log('       TALFYN AI — LIVE INFRASTRUCTURE & CONNECTIVITY AUDIT                  ');
  console.log('=============================================================================\n');

  // 1. Ollama & Qwen
  console.log('--- 1. OLLAMA & QWEN (Local LLM Serving) ---');
  const ollamaUrl = process.env.OLLAMA_URL || 'http://localhost:11434';
  const targetModel = process.env.OLLAMA_MODEL || 'talfyn-qwen';
  console.log(`Checking ${ollamaUrl}/api/tags (Target model: ${targetModel})...`);
  const ollamaRes = await checkUrl(`${ollamaUrl}/api/tags`);
  if (ollamaRes.ok) {
    const models = (ollamaRes.data.models || []).map(m => m.name);
    const hasTarget = models.some(m => m.includes(targetModel.split(':')[0]));
    console.log(`✅ Ollama is ONLINE (${ollamaRes.elapsedMs}ms)`);
    console.log(`   Available Models: ${models.length > 0 ? models.join(', ') : 'None currently installed'}`);
    console.log(`   Target model "${targetModel}" present: ${hasTarget ? '✅ YES' : '⚠️ NO (Run: ollama create ' + targetModel + ' -f Modelfile)'}`);
  } else {
    console.log(`⚠️ Ollama is OFFLINE or UNREACHABLE at ${ollamaUrl} (${ollamaRes.error})`);
    console.log(`   Architecture note: All backend agents & ML engine have graceful offline fallbacks.`);
    console.log(`   To start: run "ollama serve" or "docker compose up -d ollama"`);
  }

  // 2. Redis & BullMQ
  console.log('\n--- 2. REDIS (BullMQ Task Queue & Async Dispatch) ---');
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
  console.log(`Connecting to Redis at ${redisUrl}...`);
  try {
    const redis = new Redis(redisUrl, { connectTimeout: 3000, maxRetriesPerRequest: 1 });
    const pong = await Promise.race([
      redis.ping(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout after 3s')), 3000))
    ]);
    console.log(`✅ Redis is ONLINE. PING -> ${pong}`);
    await redis.quit().catch(() => {});
  } catch (err) {
    console.log(`⚠️ Redis is OFFLINE at ${redisUrl} (${err.message})`);
    console.log(`   Architecture note: queueService.js automatically uses in-memory async fallback dispatcher.`);
    console.log(`   To start: run "docker compose up -d redis"`);
  }

  // 3. Neo4j Graph Database
  console.log('\n--- 3. NEO4J (Graph Database for Bank Recon & Fraud) ---');
  const neo4jUri = process.env.NEO4J_URI || 'bolt://localhost:7687';
  const neo4jUser = process.env.NEO4J_USER || 'neo4j';
  const neo4jPassword = process.env.NEO4J_PASSWORD || 'password';
  console.log(`Connecting to Neo4j Bolt at ${neo4jUri} (user: ${neo4jUser})...`);
  const driver = neo4j.driver(neo4jUri, neo4j.auth.basic(neo4jUser, neo4jPassword), {
    connectionTimeout: 3000
  });
  try {
    await Promise.race([
      driver.verifyConnectivity(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout after 3s')), 3000))
    ]);
    console.log(`✅ Neo4j is ONLINE and verified`);
    const session = driver.session();
    const countRes = await session.run('MATCH (n) RETURN count(n) AS c');
    console.log(`   Graph Node Count: ${countRes.records[0].get('c').toNumber()}`);
    await session.close();
  } catch (err) {
    console.log(`⚠️ Neo4j is OFFLINE at ${neo4jUri} (${err.message})`);
    console.log(`   Architecture note: Agents use relational/in-memory fallback when graph is offline.`);
    console.log(`   To start: run "docker compose up -d neo4j" (UI at http://localhost:7474)`);
  } finally {
    await driver.close().catch(() => {});
  }

  // 4. MongoDB Database
  console.log('\n--- 4. MONGODB (Primary Database) ---');
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URL;
  console.log(`Connecting to MongoDB...`);
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 4000 });
    console.log(`✅ MongoDB connection SUCCESSFUL (${mongoose.connection.host})`);
    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log(`   Available Collections (${collections.length}): ${collections.map(c => c.name).slice(0, 10).join(', ')}${collections.length > 10 ? '...' : ''}`);
    await mongoose.disconnect();
  } catch (err) {
    console.log(`⚠️ MongoDB Primary connection failed: ${err.message}`);
    console.log(`   Note: Ensure your current IP is whitelisted in MongoDB Atlas Network Access.`);
  }

  // 5. Python ML Engine
  console.log('\n--- 5. PYTHON ML ENGINE (FastAPI port 8001) ---');
  const mlRes = await checkUrl('http://localhost:8001/');
  if (mlRes.ok) {
    console.log(`✅ Python ML Engine is ONLINE at http://localhost:8001/ (${mlRes.elapsedMs}ms)`);
    console.log(`   Response:`, mlRes.data);
  } else {
    console.log(`⚠️ Python ML Engine is OFFLINE on port 8001 (${mlRes.error})`);
    console.log(`   To start: cd mlmodels && python -m uvicorn main:app --host 0.0.0.0 --port 8001 --reload`);
  }

  // 6. Backend API Server
  console.log('\n--- 6. NODE.JS BACKEND SERVER (Port 8000) ---');
  const backendRes = await checkUrl('http://localhost:8000/');
  if (backendRes.ok) {
    console.log(`✅ Node.js Backend is ONLINE at http://localhost:8000/ (${backendRes.elapsedMs}ms)`);
    console.log(`   Response:`, backendRes.data);
  } else {
    console.log(`⚠️ Node.js Backend is OFFLINE on port 8000 (${backendRes.error})`);
    console.log(`   To start: cd backend && node server.js`);
  }

  // 7. Frontend Dev Server
  console.log('\n--- 7. FRONTEND VITE SERVER (Port 5174 / 5173 / 3000) ---');
  const fe5174 = await checkUrl('http://localhost:5174/');
  const fe5173 = await checkUrl('http://localhost:5173/');
  if (fe5174.ok) {
    console.log(`✅ Frontend is ONLINE at http://localhost:5174/ (${fe5174.elapsedMs}ms)`);
  } else if (fe5173.ok) {
    console.log(`✅ Frontend is ONLINE at http://localhost:5173/ (${fe5173.elapsedMs}ms)`);
  } else {
    console.log(`⚠️ Frontend dev server is not responding on 5174 or 5173`);
  }

  console.log('\n=============================================================================');
  console.log('                        AUDIT RUN COMPLETE                                   ');
  console.log('=============================================================================\n');
  process.exit(0);
}

runAudit().catch(err => {
  console.error('Audit run encountered fatal error:', err);
  process.exit(1);
});
