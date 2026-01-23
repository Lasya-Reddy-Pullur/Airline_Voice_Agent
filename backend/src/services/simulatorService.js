/**
 * Simulator Service
 * Generates simulated user responses for testing
 */

const { STATES } = require('../config/constants');

/**
 * Get simulated user response based on session state
 * @param {Object} session - Current session
 * @returns {string} Simulated user message
 */
function getSimulatedResponse(session) {
    switch (session.state) {
        case STATES.WAITING_NAME:
            return "Hi, this is Rahul speaking.";

        case STATES.WAITING_SERVICE_CHOICE:
            return "My PNR is ABC123. I'd like to select a seat, add extra baggage, get priority check-in, arrange a wheelchair for my mother, and travel with my pet dog.";

        case STATES.WAITING_PNR:
            return "My PNR is ABC123.";

        case STATES.CONFIRMING_FLIGHT:
            return "Yes, that is correct.";

        case STATES.SEAT_TYPE:
            return "I would prefer a window seat please.";

        case STATES.SEAT_CONFIRM:
            return "Yes, please book it.";

        case STATES.BAGGAGE_AMOUNT:
            return "I need 10 kg extra.";

        case STATES.BAGGAGE_CONFIRM:
            return "Yes, that is fine.";

        case STATES.PRIORITY_CONFIRM:
            return "Yes, please activate it.";

        case STATES.WHEELCHAIR_NAME:
            return "Her name is Mrs. Sushma Verma.";

        case STATES.WHEELCHAIR_TYPE:
            return "She needs full assistance from check-in to destination.";

        case STATES.PET_DETAILS:
            return "She is a Labrador and weighs 25 kg.";

        case STATES.VERIFY_PHONE:
            return "Yes, that is correct.";

        case STATES.WHATSAPP_CONFIRM:
            return "Yes, please send the summary.";

        case STATES.TRANSFER:
            return "Okay.";

        default:
            return "Thank you, bye.";
    }
}

module.exports = {
    getSimulatedResponse
};
