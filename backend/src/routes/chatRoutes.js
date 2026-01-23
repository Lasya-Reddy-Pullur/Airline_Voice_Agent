/**
 * Chat Routes
 * Routes for chat functionality
 */

const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');

// POST /api/chat - Handle chat messages
router.post('/chat', chatController.handleChat);

module.exports = router;
