/**
 * Booking Service
 * Handles booking data operations
 */

const fs = require('fs');
const path = require('path');

// Load bookings data
const dataPath = path.join(__dirname, '../../data/bookings.json');
const bookingsData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

/**
 * Get booking by PNR
 * @param {string} pnr - Booking PNR
 * @returns {Object|null} Booking object or null
 */
function getBookingByPNR(pnr) {
    return bookingsData.bookings[pnr] || null;
}

/**
 * Check if PNR exists
 * @param {string} pnr - Booking PNR
 * @returns {boolean}
 */
function pnrExists(pnr) {
    return !!bookingsData.bookings[pnr];
}

/**
 * Get all bookings
 * @returns {Object} All bookings
 */
function getAllBookings() {
    return bookingsData.bookings;
}

/**
 * Get flight details from booking
 * @param {Object} booking - Booking object
 * @returns {Object} Flight details
 */
function getFlightDetails(booking) {
    return booking?.flight || null;
}

module.exports = {
    getBookingByPNR,
    pnrExists,
    getAllBookings,
    getFlightDetails
};
