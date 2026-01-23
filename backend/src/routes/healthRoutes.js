/**
 * Health Routes
 * Routes for health check endpoints
 */

const express = require('express');
const router = express.Router();
const healthController = require('../controllers/healthController');

// GET /api/health - Health check
router.get('/health', healthController.getHealth);

module.exports = router;
