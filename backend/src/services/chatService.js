/**
 * Chat Service
 * Main business logic for conversation handling
 */

const { STATES, SERVICE_KEYWORDS, PRICING } = require('../config/constants');
const { isPositive, isNegative, extractPNR, extractName, generateLast4Digits, extractWeight, displayPhone, speakPhone, maskPNR } = require('../utils/helpers');
const bookingService = require('./bookingService');

/**
 * Process incoming message based on session state
 * @param {Object} session - User session
 * @param {string} message - User message
 * @returns {string} Response message
 */
function processMessage(session, message) {
    const lower = message.toLowerCase().trim();

    switch (session.state) {
        case STATES.WAITING_NAME:
            return handleName(session, message);

        case STATES.WAITING_SERVICE_CHOICE:
            return handleServiceChoice(session, message);

        case STATES.WAITING_PNR:
            return handlePnr(session, message);

        case STATES.CONFIRMING_FLIGHT:
            return handleFlightConfirmation(session, lower);

        case STATES.SEAT_TYPE:
            return handleSeatType(session, lower);

        case STATES.SEAT_CONFIRM:
            return handleSeatConfirm(session, lower);

        case STATES.BAGGAGE_AMOUNT:
            return handleBaggageAmount(session, message);

        case STATES.BAGGAGE_CONFIRM:
            return handleBaggageConfirm(session, lower);

        case STATES.PRIORITY_CONFIRM:
            return handlePriorityConfirm(session, lower);

        case STATES.WHEELCHAIR_NAME:
            return handleWheelchairName(session, message);

        case STATES.WHEELCHAIR_TYPE:
            return handleWheelchairType(session, message);

        case STATES.PET_DETAILS:
            return handlePetDetails(session, message);

        case STATES.PET_WEIGHT:
            return handlePetWeight(session, message);

        case STATES.VERIFY_PHONE:
            return handleVerifyPhone(session, lower);

        case STATES.WHATSAPP_CONFIRM:
            return handleWhatsappConfirm(session, lower);

        case STATES.WAITING_WHATSAPP_RECEIPT:
            return handleWhatsappReceipt(session, lower);

        case STATES.TRANSFER:
            return handleTransfer(session, lower);

        default:
            return "I'm sorry, I didn't understand. How may I assist you?";
    }
}

/**
 * Handle name extraction
 */
function handleName(session, message) {
    const name = extractName(message);

    if (name) {
        session.customerName = name;
        session.state = STATES.WAITING_SERVICE_CHOICE;
        return `Hello ${session.customerName}! It's great to have you on the call. How may I assist you today? I can help you with seat selection, extra baggage, priority check-in, wheelchair assistance, or pet travel. What would you like help with?`;
    }

    return "I'm sorry, I couldn't catch your name. Could you please tell me your name?";
}

/**
 * Handle service choice detection
 */
function handleServiceChoice(session, message) {
    const lower = message.toLowerCase();

    console.log('[DEBUG] handleServiceChoice - Raw message:', message);
    console.log('[DEBUG] handleServiceChoice - Lowercased:', lower);

    // Define the correct order for processing services
    const SERVICE_ORDER = ['seat', 'baggage', 'priority', 'wheelchair', 'pet'];

    // Detect all requested services
    const detectedServices = new Set();

    for (const [service, keywords] of Object.entries(SERVICE_KEYWORDS)) {
        const matchedKeyword = keywords.find(kw => lower.includes(kw));
        if (matchedKeyword) {
            console.log(`[DEBUG] Service '${service}' matched by keyword: '${matchedKeyword}'`);
            detectedServices.add(service);
        }
    }

    // Sort services in the correct processing order
    session.requestedServices = SERVICE_ORDER.filter(service => detectedServices.has(service));

    console.log('[DEBUG] Detected services:', Array.from(detectedServices));
    console.log('[DEBUG] Ordered requestedServices:', session.requestedServices);

    // Check for unknown requests
    const allKeywords = Object.values(SERVICE_KEYWORDS).flat();
    const hasKnownService = allKeywords.some(kw => lower.includes(kw));

    if (!hasKnownService && lower.length > 5) {
        session.unknownRequests.push(message);
    }

    // Check for PNR in the message
    const pnr = extractPNR(message);
    if (pnr) {
        const booking = bookingService.getBookingByPNR(pnr);
        if (booking) {
            session.pnr = pnr;
            session.booking = booking;
        }
    }

    if (session.requestedServices.length === 0 && session.unknownRequests.length === 0) {
        return `${session.customerName}, I can assist you with seat selection, adding extra baggage, priority services, wheelchair assistance, or travelling with pets. Which of these would you like to arrange?`;
    }

    // Need PNR to proceed
    if (!session.pnr) {
        session.state = STATES.WAITING_PNR;
        const serviceList = session.requestedServices.length > 0
            ? session.requestedServices.join(', ').replace(/, ([^,]*)$/, ' and $1')
            : 'your request';
        return `Certainly ${session.customerName}. To help you with ${serviceList}, I'll need your PNR or booking reference number. Could you please share that?`;
    }

    return confirmFlight(session);
}

/**
 * Handle PNR input
 */
function handlePnr(session, message) {
    const pnr = extractPNR(message);

    if (pnr) {
        const booking = bookingService.getBookingByPNR(pnr);
        if (booking) {
            session.pnr = pnr;
            session.booking = booking;
            return confirmFlight(session);
        } else {
            return `I apologize, but I couldn't find a booking with the reference ${pnr}. Could you please verify and repeat the PNR?`;
        }
    }

    return "I wasn't able to catch the PNR number. It usually consists of 6 alphanumeric characters. Could you please spell it out for me?";
}

/**
 * Confirm flight details
 */
function confirmFlight(session) {
    session.state = STATES.CONFIRMING_FLIGHT;
    const flight = session.booking.flight;
    return {
        text: `Let me just confirm the details. Your PNR is ${maskPNR(session.pnr)}, and you are travelling from ${flight.originCity} to ${flight.destinationCity} on ${flight.date}. Is that correct?`,
        speech: `Let me just confirm the details. Your PNR is ${session.pnr}, and you are travelling from ${flight.originCity} to ${flight.destinationCity} on ${flight.date}. Is that correct?`
    };
}

/**
 * Handle flight confirmation
 */
function handleFlightConfirmation(session, lower) {
    if (isPositive(lower)) {
        return startNextService(session, "Excellent.");
    } else if (isNegative(lower)) {
        session.state = STATES.WAITING_PNR;
        session.pnr = null;
        session.booking = null;
        return "I apologize. Let's try again. Could you please provide your PNR once more?";
    }

    return "I didn't quite catch that. Is the flight from " + session.booking.flight.originCity + " to " + session.booking.flight.destinationCity + " correct?";
}

/**
 * Start processing next service
 */
function startNextService(session, prefix = "") {
    console.log('[DEBUG] startNextService called');
    console.log('[DEBUG] currentServiceIndex:', session.currentServiceIndex);
    console.log('[DEBUG] requestedServices:', session.requestedServices);

    if (session.currentServiceIndex >= session.requestedServices.length) {
        console.log('[DEBUG] All services processed, moving to phone verification');
        if (!session.pendingData.last4Digits) {
            session.pendingData.last4Digits = generateLast4Digits();
        }

        session.state = STATES.VERIFY_PHONE;
        const last4 = session.pendingData.last4Digits;
        return {
            text: `${prefix} I'm all set to send you a summary. I see a phone number ending in ${displayPhone(last4)}. Is this the correct number for WhatsApp?`,
            speech: `${prefix} I'm all set to send you a summary. I see a phone number ending in ${speakPhone(last4)}. Is this the correct number for WhatsApp?`
        };
    }

    const service = session.requestedServices[session.currentServiceIndex];
    console.log('[DEBUG] Processing service:', service);

    switch (service) {
        case 'seat':
            session.state = STATES.SEAT_TYPE;
            return `${prefix} Regarding your seat, would you prefer a window seat, an aisle seat, or one with extra legroom?`;

        case 'baggage':
            session.state = STATES.BAGGAGE_AMOUNT;
            return `${prefix} For the extra baggage, how many additional kilograms would you like to add?`;

        case 'priority':
            session.state = STATES.PRIORITY_CONFIRM;
            return `${prefix} Priority boarding is available as a complimentary service. Shall I add that to your booking?`;

        case 'wheelchair':
            session.state = STATES.WHEELCHAIR_NAME;
            return `${prefix} For the wheelchair assistance, could you please tell me the name of the passenger who requires it?`;

        case 'pet':
            session.state = STATES.PET_DETAILS;
            return `${prefix} For your pet, could you please tell me the breed?`;

        default:
            console.log('[DEBUG] Unknown service, skipping:', service);
            session.currentServiceIndex++;
            return startNextService(session, prefix);
    }
}

/**
 * Handle seat type selection
 */
function handleSeatType(session, lower) {
    if (lower.includes('window')) {
        session.pendingData.seatType = 'window';
        session.pendingData.seatPrice = PRICING.seat.window.price;
        session.pendingData.seatId = PRICING.seat.window.seatId;
        session.state = STATES.SEAT_CONFIRM;
        return `Checking availability... A window seat, ${session.pendingData.seatId}, is available for Rs. ${session.pendingData.seatPrice}. Should I go ahead and book it?`;
    }

    if (lower.includes('aisle')) {
        session.pendingData.seatType = 'aisle';
        session.pendingData.seatPrice = PRICING.seat.aisle.price;
        session.pendingData.seatId = PRICING.seat.aisle.seatId;
        session.state = STATES.SEAT_CONFIRM;
        return `Let me check... An aisle seat, ${session.pendingData.seatId}, is available for Rs. ${session.pendingData.seatPrice}. Would you like to confirm this?`;
    }

    if (lower.includes('legroom') || lower.includes('extra')) {
        session.pendingData.seatType = 'extra legroom';
        session.pendingData.seatPrice = PRICING.seat.legroom.price;
        session.pendingData.seatId = PRICING.seat.legroom.seatId;
        session.state = STATES.SEAT_CONFIRM;
        return `Checking... I found an extra legroom seat, ${session.pendingData.seatId}, for Rs. ${session.pendingData.seatPrice}. Shall I book this for you?`;
    }

    return "I missed that preference. Would you like a window, aisle, or extra legroom seat?";
}

/**
 * Handle seat confirmation
 */
function handleSeatConfirm(session, lower) {
    if (isPositive(lower)) {
        session.completedServices.push({
            type: 'seat',
            details: `Seat ${session.pendingData.seatId} (${session.pendingData.seatType})`,
            price: session.pendingData.seatPrice
        });
        session.currentServiceIndex++;
        return startNextService(session, `Great, I've confirmed seat ${session.pendingData.seatId} for you.`);
    }

    if (isNegative(lower)) {
        session.state = STATES.SEAT_TYPE;
        return "Understood. Would you prefer a different option instead?";
    }

    return "Shall I confirm this seat booking? Please answer yes or no.";
}

/**
 * Handle baggage amount
 */
function handleBaggageAmount(session, message) {
    const kg = extractWeight(message);

    if (kg) {
        const cost = Math.ceil(kg / PRICING.baggage.unitSize) * PRICING.baggage.pricePerUnit;
        session.pendingData.baggageKg = kg;
        session.pendingData.baggageCost = cost;
        session.state = STATES.BAGGAGE_CONFIRM;
        return `Okay. The charge for ${kg} kg excess baggage will be Rs. ${cost}, at Rs. ${PRICING.baggage.pricePerUnit} per ${PRICING.baggage.unitSize}kg. Shall I add this?`;
    }

    return "How much extra weight do you need in kilograms?";
}

/**
 * Handle baggage confirmation
 */
function handleBaggageConfirm(session, lower) {
    if (isPositive(lower)) {
        session.completedServices.push({
            type: 'baggage',
            details: `${session.pendingData.baggageKg} kg extra baggage`,
            price: session.pendingData.baggageCost
        });
        session.currentServiceIndex++;
        return startNextService(session, "Baggage added successfully.");
    }

    if (isNegative(lower)) {
        session.currentServiceIndex++;
        return startNextService(session, "Alright, skipping baggage.");
    }

    return "Should I add the extra baggage? Please confirm.";
}

/**
 * Handle priority confirmation
 */
function handlePriorityConfirm(session, lower) {
    if (isPositive(lower)) {
        session.completedServices.push({
            type: 'priority',
            details: 'Priority check-in and boarding',
            price: 0
        });
        session.currentServiceIndex++;
        return startNextService(session, "Done. You have priority access included.");
    }

    if (isNegative(lower)) {
        session.currentServiceIndex++;
        return startNextService(session, "Okay, noted.");
    }

    return "Would you like to have priority check-in activated?";
}

/**
 * Handle wheelchair passenger name
 */
function handleWheelchairName(session, message) {
    const nameMatch = message.match(/(?:mrs\.?|mr\.?|ms\.?|dr\.?)?\s*([A-Za-z]+(?:\s+[A-Za-z]+)*)/i);

    if (nameMatch) {
        const isMatch = message.match(/is\s+(.+)$/i);
        let name = "";

        if (isMatch) {
            name = isMatch[1].replace(/[.,!?:;]*$/, '');
        } else {
            name = nameMatch[0];
        }

        name = name.replace(/\b(her|his|name|is)\b/gi, '').trim();

        session.pendingData.wheelchairName = name;
        session.state = STATES.WHEELCHAIR_TYPE;
        return `Noted. What kind of assistance will ${session.pendingData.wheelchairName} require? Gate-to-gate, check-in to boarding, or full assistance?`;
    }

    return "May I have the passenger's full name please?";
}

/**
 * Handle wheelchair type selection
 */
function handleWheelchairType(session, message) {
    let assistanceType = 'full assistance';
    const lower = message.toLowerCase();

    if (lower.includes('gate') && lower.includes('gate')) {
        assistanceType = 'gate-to-gate';
    } else if (lower.includes('boarding')) {
        assistanceType = 'check-in to boarding';
    } else if (lower.includes('check-in') || lower.includes('destination') || lower.includes('full') || lower.includes('all')) {
        assistanceType = 'full assistance from check-in to destination';
    }

    session.completedServices.push({
        type: 'wheelchair',
        details: `Wheelchair for ${session.pendingData.wheelchairName} (${assistanceType})`,
        price: 0
    });
    session.currentServiceIndex++;

    return startNextService(session, `Understood. I've arranged ${assistanceType} for ${session.pendingData.wheelchairName}. This is free of charge.`);
}

/**
 * Handle pet details - ask for breed first
 */
function handlePetDetails(session, message) {
    const breedMatch = message.match(/(labrador|retriever|german\s*shepherd|poodle|beagle|bulldog|husky|golden|persian|siamese|cat|dog)/i);

    if (breedMatch) {
        session.pendingData.petBreed = breedMatch[1];
        session.state = STATES.PET_WEIGHT;
        return `Got it, a ${session.pendingData.petBreed}. And what is the approximate weight in kilograms?`;
    }

    return "Could you please tell me your pet's breed? For example, Labrador, Beagle, Persian cat, etc.";
}

/**
 * Handle pet weight - ask for weight after getting breed
 */
function handlePetWeight(session, message) {
    const weightMatch = message.match(/(\d+)\s*(?:kg|kilo)?/i);

    if (weightMatch) {
        session.pendingData.petWeight = weightMatch[1];

        const petResponse = `Thank you. For pets on board, I'll need to connect you to our specialist team who will complete the booking and documentation for your ${session.pendingData.petBreed} weighing ${session.pendingData.petWeight} kg.`;

        if (session.completedServices.length === 0) {
            session.state = STATES.TRANSFER;
            return `${petResponse} Please hold while I transfer you to them now.`;
        }

        if (!session.pendingData.last4Digits) {
            session.pendingData.last4Digits = generateLast4Digits();
        }

        session.state = STATES.VERIFY_PHONE;
        const last4 = session.pendingData.last4Digits;
        return {
            text: `${petResponse} But before I transfer you, I have a phone number ending in ${displayPhone(last4)} on file. Is this the correct number for WhatsApp?`,
            speech: `${petResponse} But before I transfer you, I have a phone number ending in ${speakPhone(last4)} on file. Is this the correct number for WhatsApp?`
        };
    }

    return `What is the approximate weight of your ${session.pendingData.petBreed} in kilograms?`;
}

/**
 * Handle phone verification
 */
function handleVerifyPhone(session, lower) {
    if (isPositive(lower)) {
        session.state = STATES.WHATSAPP_CONFIRM;
        return "Great. Would you like me to send the summary now?";
    }

    if (isNegative(lower)) {
        return "Oh, I apologize. Could you please tell me your correct 10-digit mobile number?";
    }

    const numberMatch = lower.match(/\b(91)?(\d{10})\b/);
    if (numberMatch) {
        session.state = STATES.WHATSAPP_CONFIRM;
        const fullNumber = numberMatch[0];
        const last4 = fullNumber.slice(-4);
        return {
            text: `Thank you. I've updated your number ending in ${displayPhone(last4)}. Shall I send the summary now?`,
            speech: `Thank you. I've updated your number ending in ${speakPhone(last4)}. Shall I send the summary now?`
        };
    }

    const last4 = session.pendingData.last4Digits;
    return {
        text: `Is the number ending in ${displayPhone(last4)} correct for WhatsApp? Please say yes or no.`,
        speech: `Is the number ending in ${speakPhone(last4)} correct for WhatsApp? Please say yes or no.`
    };
}

/**
 * Handle WhatsApp confirmation
 */
function handleWhatsappConfirm(session, lower) {
    if (isPositive(lower)) {
        session.state = STATES.WAITING_WHATSAPP_RECEIPT;
        const servicesSummary = session.completedServices.length > 0
            ? ` including: ${session.completedServices.map(s => s.details).join(', ')}`
            : '';
        return `Perfect! I'm sending you a WhatsApp message with your booking summary${servicesSummary}. Please check your phone and let me know once you've received it.`;
    }

    if (isNegative(lower) || lower.includes('else') || lower.includes('more')) {
        if (lower.includes('else') || lower.includes('more') || lower.includes('another')) {
            session.state = STATES.WAITING_SERVICE_CHOICE;
            return "Sure! What else would you like help with?";
        }

        if (session.pendingData.petBreed || session.unknownRequests.length > 0) {
            session.state = STATES.TRANSFER;
            return `Alright. I'll now transfer you to our specialist team. Please hold for a moment.`;
        }

        session.state = STATES.COMPLETED;
        return `Thank you for calling Brilyant Airlines, ${session.customerName}! Have a wonderful flight!`;
    }

    return "Would you like me to send a summary to your WhatsApp? Please say yes or no.";
}

/**
 * Handle WhatsApp receipt confirmation
 */
function handleWhatsappReceipt(session, lower) {
    if (isPositive(lower) || lower.includes('received') || lower.includes('got it') || lower.includes('yes')) {
        if (session.pendingData.petBreed || session.unknownRequests.length > 0) {
            session.state = STATES.TRANSFER;
            return `Wonderful! I'm glad you received it. Now, I'll transfer you to our specialist team for the pet travel arrangements. Please hold for a moment.`;
        }

        session.state = STATES.COMPLETED;
        return `Wonderful! I'm glad you received the summary. Is there anything else I can help you with today, ${session.customerName}?`;
    }

    if (isNegative(lower) || lower.includes('not yet') || lower.includes('didn\'t') || lower.includes('no')) {
        return `No worries, please give it a moment. WhatsApp messages can sometimes take a few seconds. Please let me know once you see it on your phone.`;
    }

    if (lower.includes('else') || lower.includes('more') || lower.includes('another') || lower.includes('that\'s all') || lower.includes('nothing')) {
        if (lower.includes('that\'s all') || lower.includes('nothing') || lower.includes('no thank')) {
            if (session.pendingData.petBreed || session.unknownRequests.length > 0) {
                session.state = STATES.TRANSFER;
                return `Alright! I'll now transfer you to our specialist team. Please hold for a moment.`;
            }
            session.state = STATES.COMPLETED;
            return `Thank you for calling Brilyant Airlines, ${session.customerName}! Have a wonderful flight!`;
        }
        session.state = STATES.WAITING_SERVICE_CHOICE;
        return "Sure! What else would you like help with?";
    }

    return `Have you received the WhatsApp message with your booking summary? Please let me know.`;
}

/**
 * Handle transfer
 */
function handleTransfer(session, message) {
    session.state = STATES.CONNECTING;
    return "Connecting to specialist...";
}

/**
 * Generate WhatsApp summary
 */
function generateWhatsappSummary(session) {
    let summary = `🛫 Brilyant Airlines Booking Summary\n\n`;
    summary += `PNR: ${maskPNR(session.pnr)}\n`;
    summary += `Passenger: ${session.customerName}\n`;

    if (session.booking) {
        const f = session.booking.flight;
        summary += `Flight: ${f.number}\n`;
        summary += `Route: ${f.originCity} → ${f.destinationCity}\n`;
        summary += `Date: ${f.date}\n\n`;
    }

    if (session.completedServices.length > 0) {
        summary += `Services Added:\n`;
        let total = 0;
        session.completedServices.forEach(s => {
            summary += `✓ ${s.details}`;
            if (s.price > 0) {
                summary += ` - Rs. ${s.price}`;
                total += s.price;
            } else {
                summary += ` - FREE`;
            }
            summary += `\n`;
        });

        if (total > 0) {
            summary += `\nTotal: Rs. ${total}\n`;
            summary += `Pay at: pay.brilyant.com/${session.pnr}\n`;
        }
    }

    return summary;
}

/**
 * Get greeting message
 */
function getGreetingMessage() {
    return {
        text: "Hello, welcome to Brilyant Airlines Customer Service. This is Riya speaking. May I know your name please?",
        speech: "Hello, welcome to Brilyant Airlines Customer Service. This is Riya speaking. May I know your name please?"
    };
}

module.exports = {
    processMessage,
    getGreetingMessage,
    generateWhatsappSummary
};
