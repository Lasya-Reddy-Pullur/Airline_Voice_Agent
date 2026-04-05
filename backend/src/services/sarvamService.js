/**
 * Sarvam AI Service
 * Handles Text-to-Speech using Sarvam AI API
 * (STT is handled client-side via Web Speech API)
 */

const axios = require('axios');

const SARVAM_API_KEY = process.env.SARVAM_API_KEY;
const SARVAM_BASE_URL = process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai';
const SARVAM_TTS_URL = `${SARVAM_BASE_URL}${process.env.SARVAM_TTS_PATH || '/text-to-speech'}`;
const SARVAM_TTS_MODEL = process.env.SARVAM_TTS_MODEL || 'bulbul:v3';
const SARVAM_TTS_VOICE = process.env.SARVAM_TTS_VOICE || 'ritu';

const ensureApiKey = () => {
    if (!SARVAM_API_KEY) {
        throw new Error('Missing SARVAM_API_KEY in environment');
    }
};

/**
 * Convert text to speech using Sarvam AI
 * @param {string} text - Text to convert
 * @param {string} speaker - Voice to use (default: "ritu")
 * @param {string} language - Language code (default: "en-IN")
 * @returns {Promise<{audios: string[]}>} Base64-encoded audio
 */
async function textToSpeech(text, speaker = 'ritu', language = 'en-IN') {
    try {
        ensureApiKey();
        const response = await axios.post(SARVAM_TTS_URL, {
            text,
            target_language_code: language,
            speaker: speaker || SARVAM_TTS_VOICE,
            model: SARVAM_TTS_MODEL
        }, {
            headers: {
                'Content-Type': 'application/json',
                'api-subscription-key': SARVAM_API_KEY
            },
            timeout: 30000
        });

        return response.data;
    } catch (error) {
        console.error('Sarvam TTS Error:', error.response?.data || error.message);
        throw new Error(`TTS failed: ${error.response?.data?.message || error.message}`);
    }
}

module.exports = {
    textToSpeech
};

