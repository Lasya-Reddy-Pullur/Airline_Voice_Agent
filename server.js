const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Load data
const loadData = (filename) => {
    const filePath = path.join(__dirname, 'data', filename);
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
};

const bookingsData = loadData('bookings.json');

// Session storage
const sessions = new Map();

// Conversation states
const STATES = {
    GREETING: 'greeting',
    WAITING_NAME: 'waiting_name',
    WAITING_SERVICE_CHOICE: 'waiting_service_choice',
    WAITING_PNR: 'waiting_pnr',
    CONFIRMING_FLIGHT: 'confirming_flight',
    SEAT_TYPE: 'seat_type',
    SEAT_CONFIRM: 'seat_confirm',
    BAGGAGE_AMOUNT: 'baggage_amount',
    BAGGAGE_CONFIRM: 'baggage_confirm',
    PRIORITY_CONFIRM: 'priority_confirm',
    WHEELCHAIR_NAME: 'wheelchair_name',
    WHEELCHAIR_TYPE: 'wheelchair_type',
    PET_DETAILS: 'pet_details',
    VERIFY_PHONE: 'verify_phone',
    WHATSAPP_CONFIRM: 'whatsapp_confirm',
    TRANSFER: 'transfer',
    CONNECTING: 'connecting',
    COMPLETED: 'completed'
};

// Available services
const KNOWN_SERVICES = ['seat', 'baggage', 'priority', 'wheelchair', 'pet'];

// Create new session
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

// User Simulator Endpoint
app.post('/api/simulate-user', (req, res) => {
    const { sessionId } = req.body;
    const session = sessions.get(sessionId);

    if (!session) {
        return res.status(404).json({ error: 'Session not found' });
    }

    let userMessage = "";

    switch (session.state) {
        case STATES.WAITING_NAME:
            userMessage = "Hi, this is Rahul speaking.";
            break;

        case STATES.WAITING_SERVICE_CHOICE:
            userMessage = "My PNR is ABC123. I'd like to select a seat, add extra baggage, get priority check-in, arrange a wheelchair for my mother, and travel with my pet dog.";
            break;

        case STATES.WAITING_PNR:
            userMessage = "My PNR is ABC123.";
            break;

        case STATES.CONFIRMING_FLIGHT:
            userMessage = "Yes, that is correct.";
            break;

        case STATES.SEAT_TYPE:
            userMessage = "I would prefer a window seat please.";
            break;

        case STATES.SEAT_CONFIRM:
            userMessage = "Yes, please book it.";
            break;

        case STATES.BAGGAGE_AMOUNT:
            userMessage = "I need 10 kg extra.";
            break;

        case STATES.BAGGAGE_CONFIRM:
            userMessage = "Yes, that is fine.";
            break;

        case STATES.PRIORITY_CONFIRM:
            userMessage = "Yes, please activate it.";
            break;

        case STATES.WHEELCHAIR_NAME:
            userMessage = "Her name is Mrs. Sushma Verma.";
            break;

        case STATES.WHEELCHAIR_TYPE:
            userMessage = "She needs full assistance from check-in to destination.";
            break;

        case STATES.PET_DETAILS:
            userMessage = "She is a Labrador and weighs 25 kg.";
            break;

        case STATES.VERIFY_PHONE:
            userMessage = "Yes, that is correct.";
            break;

        case STATES.WHATSAPP_CONFIRM:
            userMessage = "Yes, please send the summary.";
            break;

        case STATES.TRANSFER:
            userMessage = "Okay.";
            break;

        default:
            userMessage = "Thank you, bye.";
            break;
    }

    // Add a small delay to simulate thinking/typing on the server side if needed, 
    // but the frontend will handle natural pauses.
    res.json({ message: userMessage });
});

// Main chat endpoint
app.post('/api/chat', (req, res) => {
    const { sessionId, message, isStart } = req.body;

    if (!sessionId) {
        return res.status(400).json({ error: 'Session ID required' });
    }

    let session = sessions.get(sessionId);

    // Start new call
    if (isStart || !session) {
        session = createSession();
        sessions.set(sessionId, session);

        const greeting = "Hello, welcome to Brilyant Airlines Customer Service. This is Riya speaking. May I know your good name please?";
        session.state = STATES.WAITING_NAME;
        return res.json({ response: greeting });
    }

    // Process based on state
    const response = processMessage(session, message);

    res.json({
        response,
        booking: session.booking,
        state: session.state
    });
});

// Main message processor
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

        case STATES.VERIFY_PHONE:
            return handleVerifyPhone(session, lower);

        case STATES.WHATSAPP_CONFIRM:
            return handleWhatsappConfirm(session, lower);

        case STATES.TRANSFER:
            return handleTransfer(session, lower);

        default:
            return "I'm sorry, I didn't understand. How may I assist you?";
    }
}

// State handlers

function handleName(session, message) {
    // Clean up the message
    const cleaned = message.trim();

    // Try different patterns to extract name
    let name = null;

    // Pattern 1: "This is Rahul", "I am Rahul", "My name is Rahul"
    const prefixMatch = cleaned.match(/(?:this is|i am|i'm|my name is|it's|call me|hi i'm|hey i'm)\s+([A-Za-z]+)/i);
    if (prefixMatch) {
        name = prefixMatch[1];
    }

    // Pattern 2: "Rahul here" or "Rahul speaking"
    if (!name) {
        const suffixMatch = cleaned.match(/^([A-Za-z]+)\s+(?:here|speaking|this side)/i);
        if (suffixMatch) {
            name = suffixMatch[1];
        }
    }

    // Pattern 3: Just a single word (the name itself)
    if (!name) {
        const singleWord = cleaned.match(/^([A-Za-z]{2,})$/i);
        if (singleWord) {
            name = singleWord[1];
        }
    }

    // Pattern 4: First capitalized word
    if (!name) {
        const firstWord = cleaned.match(/^([A-Z][a-z]+)/);
        if (firstWord) {
            name = firstWord[1];
        }
    }

    if (name) {
        // Capitalize first letter
        session.customerName = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
        session.state = STATES.WAITING_SERVICE_CHOICE;


        return `Hello ${session.customerName}! It's great to have you on the call. How may I assist you today? I can help you with seat selection, extra baggage, priority check-in, wheelchair assistance, or pet travel. What would you like help with?`;
    }

    return "I'm sorry, I couldn't catch your name. Could you please tell me your name?";
}

function handleServiceChoice(session, message) {
    const lower = message.toLowerCase();

    // Detect all requested services
    session.requestedServices = [];

    if (lower.includes('seat') || lower.includes('window') || lower.includes('aisle') || lower.includes('legroom') || lower.includes('sit')) {
        session.requestedServices.push('seat');
    }
    if (lower.includes('baggage') || lower.includes('luggage') || lower.includes('extra kg') || lower.includes('bag') || lower.includes('kilo')) {
        session.requestedServices.push('baggage');
    }
    if (lower.includes('priority') || lower.includes('check-in') || lower.includes('boarding') || lower.includes('fast track')) {
        session.requestedServices.push('priority');
    }
    if (lower.includes('wheelchair') || lower.includes('special assistance') || lower.includes('mobility') || lower.includes('handicap')) {
        session.requestedServices.push('wheelchair');
    }
    if (lower.includes('pet') || lower.includes('dog') || lower.includes('cat') || lower.includes('animal')) {
        session.requestedServices.push('pet');
    }

    // Check for unknown requests (transfer to specialist)
    const knownKeywords = ['seat', 'window', 'aisle', 'legroom', 'baggage', 'luggage', 'priority', 'check-in', 'wheelchair', 'pet', 'dog', 'cat', 'assistance'];
    const hasKnownService = knownKeywords.some(kw => lower.includes(kw));

    if (!hasKnownService && lower.length > 5) {
        session.unknownRequests.push(message);
    }

    // Check for PNR in the message
    const pnrMatch = message.match(/([A-Z]{3}\d{3})/i);
    if (pnrMatch) {
        const pnr = pnrMatch[1].toUpperCase();
        if (bookingsData.bookings[pnr]) {
            session.pnr = pnr;
            session.booking = bookingsData.bookings[pnr];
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

    // Have PNR, confirm flight
    return confirmFlight(session);
}

function handlePnr(session, message) {
    const pnrMatch = message.match(/([A-Z]{3}\d{3})/i);

    if (pnrMatch) {
        const pnr = pnrMatch[1].toUpperCase();

        if (bookingsData.bookings[pnr]) {
            session.pnr = pnr;
            session.booking = bookingsData.bookings[pnr];
            return confirmFlight(session);
        } else {
            return `I apologize, but I couldn't find a booking with the reference ${pnr}. Could you please verify and repeat the PNR?`;
        }
    }

    return "I wasn't able to catch the PNR number. It usually consists of 6 alphanumeric characters. Could you please spell it out for me?";
}

function confirmFlight(session) {
    session.state = STATES.CONFIRMING_FLIGHT;
    const b = session.booking;
    const flight = b.flight;

    return `Let me just confirm the details. You are travelling from ${flight.originCity} to ${flight.destinationCity} on ${flight.date}. Is that correct?`;
}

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

function startNextService(session, prefix = "") {
    // Check if we have more services to process
    if (session.currentServiceIndex >= session.requestedServices.length) {
        // All done with services, move to phone verification
        // Generate random 4 digits for verification demo if not exists
        if (!session.pendingData.last4Digits) {
            session.pendingData.last4Digits = Math.floor(1000 + Math.random() * 9000).toString();
        }

        session.state = STATES.VERIFY_PHONE;
        return `${prefix} I'm all set to send you a summary. I see a phone number ending in ${session.pendingData.last4Digits}. Is this the correct number for WhatsApp?`;
    }

    const service = session.requestedServices[session.currentServiceIndex];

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
            return `${prefix} For your pet, could you please specify the breed and the approximate weight in kilograms?`;

        default:
            session.currentServiceIndex++;
            return startNextService(session, prefix);
    }
}

function handleSeatType(session, lower) {
    if (lower.includes('window')) {
        session.pendingData.seatType = 'window';
        session.pendingData.seatPrice = 200;
        session.pendingData.seatId = '14A';
        session.state = STATES.SEAT_CONFIRM;
        return "Checking availability... A window seat, 14A, is available for Rs. 200. Should I go ahead and book it?";
    }

    if (lower.includes('aisle')) {
        session.pendingData.seatType = 'aisle';
        session.pendingData.seatPrice = 150;
        session.pendingData.seatId = '14C';
        session.state = STATES.SEAT_CONFIRM;
        return "Let me check... An aisle seat, 14C, is available for Rs. 150. Would you like to confirm this?";
    }

    if (lower.includes('legroom') || lower.includes('extra')) {
        session.pendingData.seatType = 'extra legroom';
        session.pendingData.seatPrice = 800;
        session.pendingData.seatId = '12A';
        session.state = STATES.SEAT_CONFIRM;
        return "Checking... I found an extra legroom seat, 12A, for Rs. 800. Shall I book this for you?";
    }

    return "I missed that preference. Would you like a window, aisle, or extra legroom seat?";
}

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

function handleBaggageAmount(session, message) {
    const kgMatch = message.match(/(\d+)/);

    if (kgMatch) {
        const kg = parseInt(kgMatch[1]);
        const cost = Math.ceil(kg / 5) * 500;
        session.pendingData.baggageKg = kg;
        session.pendingData.baggageCost = cost;
        session.state = STATES.BAGGAGE_CONFIRM;
        return `Okay. The charge for ${kg} kg excess baggage will be Rs. ${cost}, at Rs. 500 per 5kg. Shall I add this?`;
    }

    return "How much extra weight do you need in kilograms?";
}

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

function handleWheelchairName(session, message) {
    // Try to extract a name
    // Improved regex to capture "Mrs. Name" or just "Name"
    // matches: Mrs. Sushma, Mrs Sushma, Sushma Verma, etc.
    const nameMatch = message.match(/(?:mrs\.?|mr\.?|ms\.?|dr\.?)?\s*([A-Za-z]+(?:\s+[A-Za-z]+)*)/i);

    if (nameMatch) {
        // If the user says "Her name is Mrs. Sushma", we want "Mrs. Sushma".
        // The previous regex was a bit too greedy with splitting.

        // Let's use a simpler heuristic for this demo:
        // Look for "is [NAME]" pattern first
        const isMatch = message.match(/is\s+(.+)$/i);
        let name = "";

        if (isMatch) {
            // Remove any punctuation
            name = isMatch[1].replace(/[.,!?:;]*$/, '');
        } else {
            // Fallback to the whole message or matched group
            name = nameMatch[0];
        }

        // Clean it up
        name = name.replace(/\b(her|his|name|is)\b/gi, '').trim();

        session.pendingData.wheelchairName = name;
        session.state = STATES.WHEELCHAIR_TYPE;
        return `Noted. What kind of assistance will ${session.pendingData.wheelchairName} require? Gate-to-gate, check-in to boarding, or full assistance?`;
    }

    return "May I have the passenger's full name please?";
}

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

function handlePetDetails(session, message) {
    const breedMatch = message.match(/(labrador|retriever|german\s*shepherd|poodle|beagle|bulldog|husky|golden|persian|siamese|cat|dog)/i);
    const weightMatch = message.match(/(\d+)\s*(?:kg|kilo)?/i);

    if (breedMatch || weightMatch) {
        const breed = breedMatch ? breedMatch[1] : 'pet';
        const weight = weightMatch ? weightMatch[1] : 'unknown';

        session.pendingData.petBreed = breed;
        session.pendingData.petWeight = weight;

        const petResponse = `For pets on board, I’ll need to connect you to our specialist team who will complete the booking and documentation for your ${breed}${weight !== 'unknown' ? ` weighing ${weight} kg` : ''}.`;

        // If 'pet' is the only service (others count is 0), skip summary and transfer
        if (session.completedServices.length === 0) {
            session.state = STATES.TRANSFER;
            return `${petResponse} Please hold while I transfer you to them now.`;
        }

        // If there are other services, we proceed to verification/summary, but we say the pet line first
        // Generate random 4 digits for verification
        if (!session.pendingData.last4Digits) {
            session.pendingData.last4Digits = Math.floor(1000 + Math.random() * 9000).toString();
        }

        session.state = STATES.VERIFY_PHONE;

        return `${petResponse} But before I transfer you, I have a phone number ending in ${session.pendingData.last4Digits} on file. Is this the correct number for WhatsApp?`;
    }

    return "Could you please tell me your pet's breed and approximate weight in kilograms?";
}

function handleVerifyPhone(session, lower) {
    if (isPositive(lower)) {
        session.state = STATES.WHATSAPP_CONFIRM; // Now proceed to actually sending it
        return "Great. Would you like me to send the summary now?";
    }

    if (isNegative(lower)) {
        return "Oh, I apologize. Could you please tell me your correct 10-digit mobile number?";
    }

    // Check if they provided a new number
    const numberMatch = lower.match(/(\d{10})/);
    if (numberMatch) {
        session.state = STATES.WHATSAPP_CONFIRM;
        return `Thank you. I've updated your number ending in ${numberMatch[1].slice(-4)}. Shall I send the summary now?`;
    }

    return `Is the number ending in ${session.pendingData.last4Digits} correct for WhatsApp? Please say yes or no.`;
}

function handleWhatsappConfirm(session, lower) {
    if (isPositive(lower)) {
        const summary = generateWhatsappSummary(session);

        // Check if we need to transfer for pet or unknown requests
        if (session.pendingData.petBreed || session.unknownRequests.length > 0) {
            session.state = STATES.TRANSFER;
            return `Perfect! I'm sending you a WhatsApp message with your booking summary including: ${session.completedServices.map(s => s.details).join(', ')}. Please check your phone for the message. Now, I'll transfer you to our specialist team. Please hold for a moment.`;
        }

        session.state = STATES.COMPLETED;
        return `Perfect! I'm sending you a WhatsApp message with your booking summary. Thank you for calling Brilyant Airlines, ${session.customerName}! Have a wonderful flight!`;
    }

    if (isNegative(lower) || lower.includes('else') || lower.includes('more')) {
        // Check if they want something else
        if (lower.includes('else') || lower.includes('more') || lower.includes('another')) {
            session.state = STATES.WAITING_SERVICE_CHOICE;
            return "Sure! What else would you like help with?";
        }

        // Check if we need to transfer
        if (session.pendingData.petBreed || session.unknownRequests.length > 0) {
            session.state = STATES.TRANSFER;
            return `Alright. I'll now transfer you to our specialist team. Please hold for a moment.`;
        }

        session.state = STATES.COMPLETED;
        return `Thank you for calling Brilyant Airlines, ${session.customerName}! Have a wonderful flight!`;
    }

    return "Would you like me to send a summary to your WhatsApp? Please say yes or no.";
}

function generateWhatsappSummary(session) {
    let summary = `🛫 Brilyant Airlines Booking Summary\n\n`;
    summary += `PNR: ${session.pnr}\n`;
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

function handleTransfer(session, message) {
    // Whatever the user says (e.g., "okay"), we proceed to connect
    session.state = STATES.CONNECTING;
    return "Connecting to specialist...";
}

// Helper functions
function isPositive(text) {
    return /^(yes|yeah|yep|sure|okay|ok|please|go ahead|correct|right|that's right|fine|absolutely|definitely)/i.test(text);
}

function isNegative(text) {
    return /^(no|nope|nah|cancel|wrong|incorrect|not right)/i.test(text);
}

// API endpoints
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`\n🛫 Brilyant Voice AI`);
    console.log(`   http://localhost:${PORT}`);
    console.log(`\n   PNRs: ABC123, XYZ789, DEF456\n`);
});
