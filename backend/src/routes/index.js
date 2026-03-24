/**
 * Routes Index
 * Aggregates all route modules
 */

const express = require('express');
const router = express.Router();

const chatRoutes = require('./chatRoutes');
const simulatorRoutes = require('./simulatorRoutes');
const healthRoutes = require('./healthRoutes');
const sarvamRoutes = require('./sarvamRoutes');

// Mount routes
router.use('/', chatRoutes);
router.use('/', simulatorRoutes);
router.use('/', healthRoutes);
router.use('/', sarvamRoutes);

module.exports = router;
