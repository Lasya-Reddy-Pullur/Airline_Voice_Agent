/**
 * Helper utility functions
 */

/**
 * Check if text indicates a positive response
 * @param {string} text - User input text
 * @returns {boolean}
 */
function isPositive(text) {
    return /^(yes|yeah|yep|sure|okay|ok|please|go ahead|correct|right|that's right|fine|absolutely|definitely)/i.test(text);
}

/**
 * Check if text indicates a negative response
 * @param {string} text - User input text
 * @returns {boolean}
 */
function isNegative(text) {
    return /^(no|nope|nah|cancel|wrong|incorrect|not right)/i.test(text);
}

/**
 * Extract PNR from message
 * @param {string} message - User message
 * @returns {string|null}
 */
function extractPNR(message) {
    const match = message.match(/([A-Z]{3}\d{3})/i);
    return match ? match[1].toUpperCase() : null;
}

/**
 * Extract name from message using various patterns
 * @param {string} message - User message
 * @returns {string|null}
 */
function extractName(message) {
    const cleaned = message.trim();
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
        return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
    }

    return null;
}

/**
 * Generate random 4-digit number
 * @returns {string}
 */
function generateLast4Digits() {
    return Math.floor(1000 + Math.random() * 9000).toString();
}

/**
 * Extract weight in kg from message
 * @param {string} message - User message
 * @returns {number|null}
 */
function extractWeight(message) {
    const match = message.match(/(\d+)/);
    return match ? parseInt(match[1]) : null;
}

/**
 * Format phone number for display
 * @param {string} digits - Phone digits
 * @returns {string}
 */
function displayPhone(digits) {
    return "******" + digits;
}

/**
 * Format phone number for speech (spaced out digits)
 * @param {string} digits - Phone digits
 * @returns {string}
 */
function speakPhone(digits) {
    if (!digits) return "";
    return digits.split('').join(' ');
}

/**
 * Mask PNR for display
 * @param {string} pnr - PNR string
 * @returns {string}
 */
function maskPNR(pnr) {
    return "******";
}

module.exports = {
    isPositive,
    isNegative,
    extractPNR,
    extractName,
    generateLast4Digits,
    extractWeight,
    displayPhone,
    speakPhone,
    maskPNR
};
