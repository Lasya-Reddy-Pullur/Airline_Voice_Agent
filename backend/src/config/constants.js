/**
 * Application Constants
 * Centralized configuration for conversation states and services
 */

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
    PET_WEIGHT: 'pet_weight',
    VERIFY_PHONE: 'verify_phone',
    WHATSAPP_CONFIRM: 'whatsapp_confirm',
    WAITING_WHATSAPP_RECEIPT: 'waiting_whatsapp_receipt',
    TRANSFER: 'transfer',
    CONNECTING: 'connecting',
    COMPLETED: 'completed'
};

// Available services
const KNOWN_SERVICES = ['seat', 'baggage', 'priority', 'wheelchair', 'pet'];

// Service keywords for detection
const SERVICE_KEYWORDS = {
    seat: ['seat', 'window', 'aisle', 'legroom', 'sit', 'select', 'selection', 'seating'],
    baggage: ['baggage', 'luggage', 'extra kg', 'bag', 'kilo'],
    priority: ['priority', 'check-in', 'checking', 'boarding', 'fast track'],
    wheelchair: ['wheelchair', 'wheel chair', 'wheel-chair', 'special assistance', 'mobility', 'handicap', 'disabled', 'elderly assistance', 'mother needs', 'father needs', 'parent needs'],
    pet: ['pet', 'dog', 'cat', 'animal']
};

// Pricing configuration
const PRICING = {
    seat: {
        window: { price: 2000, seatId: '14A' },
        aisle: { price: 150, seatId: '14C' },
        legroom: { price: 3000, seatId: '12A' }
    },
    baggage: {
        pricePerUnit: 500,
        unitSize: 5 // kg per unit
    }
};

module.exports = {
    STATES,
    KNOWN_SERVICES,
    SERVICE_KEYWORDS,
    PRICING
};
