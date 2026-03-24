/**
 * Sarvam AI Routes
 * Proxy endpoints for Sarvam AI TTS and STT APIs
 */

const express = require('express');
const multer = require('multer');
const router = express.Router();
const { textToSpeech, speechToText } = require('../services/sarvamService');

// Configure multer for audio file uploads (in-memory storage)
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB max
});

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

/**
 * POST /api/sarvam/stt
 * Convert speech to text
 * Body: multipart form-data with 'audio' file
 * Returns: { transcript: string }
 */
router.post('/sarvam/stt', upload.single('audio'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Audio file is required' });
        }

        const language = req.body.language || 'en-IN';
        const mime = (req.file.mimetype || 'audio/webm').split(';')[0].trim();
        const result = await speechToText(req.file.buffer, req.file.originalname || 'recording.webm', mime, language);
        res.json(result);
    } catch (error) {
        console.error('STT Route Error:', error.message);
        res.status(500).json({ error: 'Speech-to-text conversion failed', details: error.message });
    }
});

module.exports = router;
