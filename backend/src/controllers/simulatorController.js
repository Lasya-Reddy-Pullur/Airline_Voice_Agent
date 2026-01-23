/**
 * Simulator Controller
 * Handles user simulation requests for testing
 */

const sessionService = require('../services/sessionService');
const simulatorService = require('../services/simulatorService');

/**
 * Simulate user response
 * POST /api/simulate-user
 */
function simulateUser(req, res) {
    const { sessionId } = req.body;
    const session = sessionService.getSession(sessionId);

    if (!session) {
        return res.status(404).json({ error: 'Session not found' });
    }

    const userMessage = simulatorService.getSimulatedResponse(session);
    res.json({ message: userMessage });
}

module.exports = {
    simulateUser
};
