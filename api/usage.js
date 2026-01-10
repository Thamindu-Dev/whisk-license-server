import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
);

const FREE_MONTHLY_LIMIT = 10;

function getCurrentMonthYear() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default async function handler(req, res) {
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
        const { action, deviceFingerprint, tier } = req.body;

        if (!deviceFingerprint) {
            return res.status(400).json({ error: 'Missing device fingerprint' });
        }

        const monthYear = getCurrentMonthYear();

        // GET usage - returns current count and remaining
        if (action === 'get') {
            // PRO users have unlimited
            if (tier === 'pro') {
                return res.status(200).json({
                    success: true,
                    tier: 'pro',
                    used: 0,
                    remaining: 'unlimited',
                    limit: 'unlimited',
                    monthYear
                });
            }

            // FREE users - get from database
            const { data, error } = await supabase
                .from('usage_tracking')
                .select('usage_count')
                .eq('device_fingerprint', deviceFingerprint)
                .eq('month_year', monthYear)
                .single();

            const used = data?.usage_count || 0;
            const remaining = Math.max(0, FREE_MONTHLY_LIMIT - used);

            return res.status(200).json({
                success: true,
                tier: 'free',
                used,
                remaining,
                limit: FREE_MONTHLY_LIMIT,
                monthYear
            });
        }

        // INCREMENT usage - called after each successful generation
        if (action === 'increment') {
            // PRO users - no tracking needed
            if (tier === 'pro') {
                return res.status(200).json({
                    success: true,
                    tier: 'pro',
                    remaining: 'unlimited'
                });
            }

            // Check current usage first
            const { data: existing } = await supabase
                .from('usage_tracking')
                .select('usage_count')
                .eq('device_fingerprint', deviceFingerprint)
                .eq('month_year', monthYear)
                .single();

            const currentUsage = existing?.usage_count || 0;

            // Check if limit reached
            if (currentUsage >= FREE_MONTHLY_LIMIT) {
                return res.status(403).json({
                    success: false,
                    error: 'Monthly limit reached',
                    used: currentUsage,
                    remaining: 0,
                    limit: FREE_MONTHLY_LIMIT
                });
            }

            // Upsert - increment or create
            const { data, error } = await supabase
                .from('usage_tracking')
                .upsert({
                    device_fingerprint: deviceFingerprint,
                    month_year: monthYear,
                    usage_count: currentUsage + 1,
                    updated_at: new Date().toISOString()
                }, {
                    onConflict: 'device_fingerprint,month_year'
                })
                .select()
                .single();

            if (error) {
                console.error('Usage increment error:', error);
                return res.status(500).json({ error: 'Failed to update usage' });
            }

            const newUsage = data.usage_count;
            const remaining = Math.max(0, FREE_MONTHLY_LIMIT - newUsage);

            return res.status(200).json({
                success: true,
                tier: 'free',
                used: newUsage,
                remaining,
                limit: FREE_MONTHLY_LIMIT
            });
        }

        // CHECK if can generate (before starting)
        if (action === 'check') {
            if (tier === 'pro') {
                return res.status(200).json({
                    canGenerate: true,
                    tier: 'pro',
                    remaining: 'unlimited'
                });
            }

            const { data } = await supabase
                .from('usage_tracking')
                .select('usage_count')
                .eq('device_fingerprint', deviceFingerprint)
                .eq('month_year', monthYear)
                .single();

            const used = data?.usage_count || 0;
            const remaining = Math.max(0, FREE_MONTHLY_LIMIT - used);

            return res.status(200).json({
                canGenerate: remaining > 0,
                tier: 'free',
                used,
                remaining,
                limit: FREE_MONTHLY_LIMIT
            });
        }

        return res.status(400).json({ error: 'Invalid action' });

    } catch (error) {
        console.error('Usage API error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
