const express = require('express');
const router = express.Router();
const queueService = require('../services/queueService');
const neo4jService = require('../services/neo4jService');
const mongoose = require('mongoose');

router.get('/', async (req, res) => {
  const mongoConnected = mongoose.connection.readyState === 1; // 1 = connected
  const [redisHealthy, neo4jStats] = await Promise.all([
    queueService.isHealthy().catch(() => false),
    neo4jService.getStats().catch(err => ({ healthy: false, error: err.message }))
  ]);

  const neo4jHealthy = Boolean(neo4jStats?.healthy);
  const isHealthyOverall = mongoConnected;
  const status = isHealthyOverall ? (redisHealthy && neo4jHealthy ? 'UP' : 'DEGRADED') : 'DOWN';
  const httpStatus = isHealthyOverall ? 200 : 503;

  res.status(httpStatus).json({
    status,
    mongo: mongoConnected ? 'connected' : 'disconnected',
    redis: redisHealthy ? 'online' : 'offline',
    neo4j: neo4jHealthy ? 'online' : 'offline',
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
