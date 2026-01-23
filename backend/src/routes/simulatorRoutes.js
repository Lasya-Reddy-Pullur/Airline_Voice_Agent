/**
 * Simulator Routes
 * Routes for user simulation testing
 */

const express = require('express');
const router = express.Router();
const simulatorController = require('../controllers/simulatorController');

// POST /api/simulate-user - Simulate user responses
router.post('/simulate-user', simulatorController.simulateUser);

module.exports = router;
