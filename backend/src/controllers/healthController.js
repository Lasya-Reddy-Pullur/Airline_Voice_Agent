/**
 * Health Controller
 * Handles health check endpoints
 */

/**
 * Health check endpoint
 * GET /api/health
 */
function getHealth(req, res) {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
}

module.exports = {
    getHealth
};
