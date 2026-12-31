const express = require('express');
const router = express.Router();
const queueService = require('../services/queueService');
const neo4jService = require('../services/neo4jService');
const mongoose = require('mongoose');
const axios = require('axios');

const ML_ENGINE_URL = process.env.ML_ENGINE_URL || 'http://127.0.0.1:8001';

router.get('/', async (req, res) => {
  const mongoConnected = mongoose.connection.readyState === 1; // 1 = connected
  
  const [redisHealthy, neo4jStats, mlHealthy] = await Promise.all([
    queueService.isHealthy().catch(() => false),
    neo4jService.getStats().catch(err => ({ healthy: false, error: err.message })),
    axios.get(`${ML_ENGINE_URL}/`, { timeout: 3000 }).then(r => r.status === 200).catch(() => false)
  ]);

  const neo4jHealthy = Boolean(neo4jStats?.healthy);
  const isHealthyOverall = mongoConnected;
  const allServicesHealthy = isHealthyOverall && redisHealthy && neo4jHealthy && mlHealthy;
  const status = allServicesHealthy ? 'UP' : (isHealthyOverall ? 'DEGRADED' : 'DOWN');
  const httpStatus = isHealthyOverall ? 200 : 503;

  res.status(httpStatus).json({
    status,
    allGreen: allServicesHealthy,
    services: {
      mongo: mongoConnected ? 'UP' : 'DOWN',
      redis: redisHealthy ? 'UP' : 'DOWN',
      neo4j: neo4jHealthy ? 'UP' : 'DOWN',
      mlEngine: mlHealthy ? 'UP' : 'DOWN'
    },
    mongo: mongoConnected ? 'connected' : 'disconnected',
    redis: redisHealthy ? 'online' : 'offline',
    neo4j: neo4jHealthy ? 'online' : 'offline',
    mlEngine: mlHealthy ? 'online' : 'offline',
    neo4jDetails: neo4jHealthy ? {
      nodes: neo4jStats.nodeCount,
      relationships: neo4jStats.relationshipCount,
      latencyMs: neo4jStats.latencyMs,
      labels: neo4jStats.labels
    } : { error: neo4jStats?.error || 'unreachable' }
  });
});

// Dedicated deep-dive endpoint for Neo4j verification
router.get('/neo4j', async (req, res) => {
  try {
    const stats = await neo4jService.getStats();
    if (stats.healthy) {
      return res.json({ status: 'UP', ...stats });
    }
    return res.status(503).json({ status: 'DOWN', ...stats });
  } catch (err) {
    return res.status(500).json({ status: 'ERROR', error: err.message });
  }
});

module.exports = router;
