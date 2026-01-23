/**
 * Chat Controller
 * Handles chat-related HTTP requests
 */

const sessionService = require('../services/sessionService');
const chatService = require('../services/chatService');
const { STATES } = require('../config/constants');

/**
 * Handle chat messages
 * POST /api/chat
 */
function handleChat(req, res) {
    const { sessionId, message, isStart } = req.body;

    if (!sessionId) {
        return res.status(400).json({ error: 'Session ID required' });
    }

    let session = sessionService.getSession(sessionId);

    // Start new call
    if (isStart || !session) {
        session = sessionService.createAndStoreSession(sessionId);
        const greeting = chatService.getGreetingMessage();
        session.state = STATES.WAITING_NAME;

        return res.json({ response: greeting });
    }

    // Process based on state
    const response = chatService.processMessage(session, message);

    res.json({
        response,
        booking: session.booking,
        state: session.state
    });
}

module.exports = {
    handleChat
};
