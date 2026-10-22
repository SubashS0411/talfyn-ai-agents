const express = require('express');
const router = express.Router();
const queueService = require('../services/queueService');
const mongoose = require('mongoose');

router.get('/', async (req, res) => {
  const mongoConnected = mongoose.connection.readyState === 1; // 1 = connected
  const redisHealthy = await queueService.isHealthy();
  const status = redisHealthy && mongoConnected ? 'UP' : 'DOWN';
  const httpStatus = redisHealthy ? 200 : 503;
  res.status(httpStatus).json({
    status,
    redis: redisHealthy ? 'online' : 'offline'
  });
});

module.exports = router;
