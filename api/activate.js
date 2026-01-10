// api/activate.js
import crypto from 'crypto';

// Shared license database (In production, use a real database)
// This should be synced with validate.js or use external DB
const LICENSE_DATABASE = {
    'WHISK-PRO-2024-ABCD1234': {
        email: 'user@example.com',
        tier: 'pro',
        expiresAt: '2027-12-31',
        maxActivations: 3,
        activations: []
    },
    'WHISK-FREE-2024-WXYZ5678': {
        email: 'free@example.com',
        tier: 'free',
        expiresAt: '2026-12-31',
        maxActivations: 1,
        activations: []
    }
};

// Generate device fingerprint hash
function hashDeviceFingerprint(fingerprint) {
    return crypto.createHash('sha256').update(fingerprint).digest('hex');
}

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
        const { licenseKey, deviceFingerprint, action } = req.body;

        // Validate input
        if (!licenseKey || !deviceFingerprint) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing license key or device fingerprint' 
            });
        }

        // Check if license exists
        const license = LICENSE_DATABASE[licenseKey];
        
        if (!license) {
            return res.status(401).json({ 
                success: false, 
                error: 'Invalid license key' 
            });
        }

        const deviceHash = hashDeviceFingerprint(deviceFingerprint);

        // Handle different actions
        if (action === 'deactivate') {
            // Remove device from activations
            const index = license.activations.indexOf(deviceHash);
            if (index > -1) {
                license.activations.splice(index, 1);
                return res.status(200).json({
                    success: true,
                    message: 'Device deactivated successfully',
                    remainingActivations: license.maxActivations - license.activations.length
                });
            } else {
                return res.status(404).json({
                    success: false,
                    error: 'Device not found in activations'
                });
            }
        }

        // Default: activate device
        if (license.activations.includes(deviceHash)) {
            return res.status(200).json({
                success: true,
                message: 'Device already activated',
                activationsUsed: license.activations.length,
                maxActivations: license.maxActivations
            });
        }

        if (license.activations.length >= license.maxActivations) {
            return res.status(403).json({
                success: false,
                error: 'Maximum activation limit reached',
                activationsUsed: license.activations.length,
                maxActivations: license.maxActivations
            });
        }

        // Add new activation
        license.activations.push(deviceHash);

        return res.status(200).json({
            success: true,
            message: 'Device activated successfully',
            activationsUsed: license.activations.length,
            maxActivations: license.maxActivations,
            tier: license.tier,
            expiresAt: license.expiresAt
        });

    } catch (error) {
        console.error('Activation error:', error);
        return res.status(500).json({ 
            success: false, 
            error: 'Server error' 
        });
    }
}
