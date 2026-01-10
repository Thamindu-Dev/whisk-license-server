// api/activate.js
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || 'https://xynqpjlwrzwijmesywjp.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
});

function hashDeviceFingerprint(fingerprint) {
    return crypto.createHash('sha256').update(fingerprint).digest('hex');
}

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    try {
        const { licenseKey, deviceFingerprint, action } = req.body;

        if (!licenseKey || !deviceFingerprint) {
            return res.status(400).json({ success: false, error: 'Missing license key or device fingerprint' });
        }

        // Get license
        const { data: license, error: licenseError } = await supabase
            .from('licenses')
            .select('*')
            .eq('license_key', licenseKey)
            .single();
        
        if (licenseError || !license) {
            return res.status(401).json({ success: false, error: 'Invalid license key' });
        }

        const deviceHash = hashDeviceFingerprint(deviceFingerprint);

        // Handle deactivation
        if (action === 'deactivate') {
            const { error } = await supabase
                .from('activations')
                .update({ is_active: false })
                .eq('license_id', license.id)
                .eq('device_fingerprint_hash', deviceHash);

            if (error) {
                return res.status(404).json({ success: false, error: 'Device not found in activations' });
            }

            const { count } = await supabase
                .from('activations')
                .select('*', { count: 'exact', head: true })
                .eq('license_id', license.id)
                .eq('is_active', true);

            return res.status(200).json({
                success: true,
                message: 'Device deactivated successfully',
                remainingActivations: license.max_activations - (count || 0)
            });
        }

        // Get current activations
        const { data: activations } = await supabase
            .from('activations')
            .select('*')
            .eq('license_id', license.id)
            .eq('is_active', true);

        const currentActivations = activations || [];
        const existingActivation = currentActivations.find(a => a.device_fingerprint_hash === deviceHash);

        if (existingActivation) {
            return res.status(200).json({
                success: true,
                message: 'Device already activated',
                activationsUsed: currentActivations.length,
                maxActivations: license.max_activations
            });
        }

        if (currentActivations.length >= license.max_activations) {
            return res.status(403).json({
                success: false,
                error: 'Maximum activation limit reached',
                activationsUsed: currentActivations.length,
                maxActivations: license.max_activations
            });
        }

        // Add new activation
        await supabase.from('activations').insert({
            license_id: license.id,
            device_fingerprint_hash: deviceHash,
            device_info: { 
                ip: req.headers['x-forwarded-for'] || 'unknown',
                userAgent: req.headers['user-agent'] || 'unknown'
            }
        });

        return res.status(200).json({
            success: true,
            message: 'Device activated successfully',
            activationsUsed: currentActivations.length + 1,
            maxActivations: license.max_activations,
            tier: license.tier,
            expiresAt: license.expires_at
        });

    } catch (error) {
        console.error('Activation error:', error);
        return res.status(500).json({ success: false, error: 'Server error' });
    }
}
