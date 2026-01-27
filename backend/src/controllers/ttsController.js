const axios = require('axios');

/**
 * Handle Text-to-Speech requests using ElevenLabs
 */
exports.handleTTS = async (req, res) => {
    const { text, voiceId } = req.body;
    // Using 'api_key' as identified from .env
    const XI_API_KEY = process.env.api_key;
    // Specific voice ID requested by user
    const VOICE_ID = voiceId || 'kL06KYMvPY56NluIQ72m';

    if (!text) {
        return res.status(400).json({ error: 'Text is required' });
    }

    if (!XI_API_KEY) {
        console.error('ElevenLabs API Key missing in .env (expected api_key)');
        return res.status(500).json({ error: 'Server configuration error' });
    }

    try {
        const response = await axios({
            method: 'POST',
            url: `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?optimize_streaming_latency=4`,
            headers: {
                'Accept': 'audio/mpeg',
                'Content-Type': 'application/json',
                'xi-api-key': XI_API_KEY
            },
            data: {
                text: ` ${text}`, // Prepend space to avoid start cutoff
                model_id: 'eleven_turbo_v2', // Low latency model
                voice_settings: {
                    stability: 0.5,
                    similarity_boost: 0.75
                }
            },
            responseType: 'stream'
        });

        res.set('Content-Type', 'audio/mpeg');
        response.data.pipe(res);

    } catch (error) {
        console.error('TTS Error:', error.message);
        if (error.response) {
            // If response is a stream, we might not see the error body easily without consuming it, 
            // but axios usually throws on non-2xx.
            console.error('TTS API Status:', error.response.status);
        }
        res.status(500).json({ error: 'TTS generation failed' });
    }
};
