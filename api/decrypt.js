// api/decrypt.js
import crypto from 'crypto';

export default async function handler(req, res) {
    // Enable CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { encryptedData, iv, licenseKey } = req.body;

        // Validate input
        if (!encryptedData || !iv) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing encrypted data or IV' 
            });
        }

        const algorithm = 'aes-256-cbc';
        const key = crypto.scryptSync(process.env.ENCRYPTION_SECRET || 'default-secret-key-change-me', 'salt', 32);
        
        const decipher = crypto.createDecipheriv(algorithm, key, Buffer.from(iv, 'hex'));
        let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
        decrypted += decipher.final('utf8');

        return res.status(200).json({
            success: true,
            code: decrypted
        });

    } catch (error) {
        console.error('Decryption error:', error);
        return res.status(500).json({ 
            success: false, 
            error: 'Decryption failed' 
        });
    }
}
