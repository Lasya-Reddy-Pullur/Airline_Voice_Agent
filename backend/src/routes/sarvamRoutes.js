/**
 * Sarvam AI Routes
 * Proxy endpoint for Sarvam AI TTS API
 * (STT is now handled client-side via Web Speech API)
 */

const express = require('express');
const router = express.Router();
const { textToSpeech } = require('../services/sarvamService');

/**
 * POST /api/sarvam/tts
 * Convert text to speech
 * Body: { text: string, speaker?: string, language?: string }
 * Returns: { audios: string[] } (base64-encoded audio)
 */
router.post('/sarvam/tts', async (req, res) => {
    try {
        const { text, speaker = 'ritu', language = 'en-IN' } = req.body;

        if (!text || !text.trim()) {
            return res.status(400).json({ error: 'Text is required' });
        }

        const result = await textToSpeech(text.trim(), speaker, language);
        res.json(result);
    } catch (error) {
        console.error('TTS Route Error:', error.message);
        res.status(500).json({ error: 'Text-to-speech conversion failed', details: error.message });
    }
});

module.exports = router;
