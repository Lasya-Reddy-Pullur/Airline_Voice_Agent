/**
 * Session Service
 * Manages user session storage and operations
 */

const { STATES } = require('../config/constants');

// Session storage (in-memory)
const sessions = new Map();

/**
 * Create a new session object
 * @returns {Object} New session object
 */
function createSession() {
    return {
        state: STATES.GREETING,
        customerName: null,
        pnr: null,
        booking: null,
        requestedServices: [],
        currentServiceIndex: 0,
        completedServices: [],
        pendingData: {},
        unknownRequests: []
    };
}

/**
 * Get session by ID
 * @param {string} sessionId - Session identifier
 * @returns {Object|undefined} Session object or undefined
 */
function getSession(sessionId) {
    return sessions.get(sessionId);
}

/**
 * Set/update session
 * @param {string} sessionId - Session identifier
 * @param {Object} session - Session object
 */
function setSession(sessionId, session) {
    sessions.set(sessionId, session);
}

/**
 * Create and store a new session
 * @param {string} sessionId - Session identifier
 * @returns {Object} New session object
 */
function createAndStoreSession(sessionId) {
    const session = createSession();
    sessions.set(sessionId, session);
    return session;
}

/**
 * Delete session
 * @param {string} sessionId - Session identifier
 */
function deleteSession(sessionId) {
    sessions.delete(sessionId);
}

/**
 * Check if session exists
 * @param {string} sessionId - Session identifier
 * @returns {boolean}
 */
function hasSession(sessionId) {
    return sessions.has(sessionId);
}

module.exports = {
    createSession,
    getSession,
    setSession,
    createAndStoreSession,
    deleteSession,
    hasSession
};
