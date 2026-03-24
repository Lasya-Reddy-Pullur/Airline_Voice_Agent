/**
 * Sarvam AI Service
 * Handles Text-to-Speech and Speech-to-Text using Sarvam AI API
 */

const axios = require('axios');
const FormData = require('form-data');

const SARVAM_API_KEY = process.env.SARVAM_API_KEY;
const SARVAM_BASE_URL = process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai';
const SARVAM_TTS_URL = `${SARVAM_BASE_URL}${process.env.SARVAM_TTS_PATH || '/text-to-speech'}`;
const SARVAM_STT_URL = `${SARVAM_BASE_URL}${process.env.SARVAM_STT_PATH || '/speech-to-text'}`;
const SARVAM_TTS_MODEL = process.env.SARVAM_TTS_MODEL || 'bulbul:v3';
const SARVAM_STT_MODEL = process.env.SARVAM_STT_MODEL || 'saaras:v3';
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

/**
 * Convert speech to text using Sarvam AI
 * @param {Buffer} audioBuffer - Audio file buffer
 * @param {string} filename - Original filename
 * @param {string} language - Language code (default: "en-IN")
 * @returns {Promise<{transcript: string}>} Transcribed text
 */
async function speechToText(audioBuffer, filename = 'audio.webm', contentType = 'audio/webm', language = 'en-IN') {
    try {
        ensureApiKey();
        const form = new FormData();
        form.append('file', audioBuffer, {
            filename: filename,
            contentType: contentType
        });
        form.append('language_code', language);
        form.append('model', SARVAM_STT_MODEL);
        form.append('mode', 'transcribe');

        const response = await axios.post(SARVAM_STT_URL, form, {
            headers: {
                ...form.getHeaders(),
                'api-subscription-key': SARVAM_API_KEY
            },
            timeout: 30000
        });

        return response.data;
    } catch (error) {
        console.error('Sarvam STT Error:', error.response?.data || error.message);
        throw new Error(`STT failed: ${error.response?.data?.message || error.message}`);
    }
}

module.exports = {
    textToSpeech,
    speechToText
};
