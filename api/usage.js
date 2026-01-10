import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
);

const FREE_WEEKLY_LIMIT = 5;

// Simple rate limiting
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW = 60000; // 1 minute
const RATE_LIMIT_MAX = 20; // Max 20 requests per minute

function checkRateLimit(ip) {
    const now = Date.now();
    const record = rateLimitMap.get(ip);
    
    if (!record || now - record.timestamp > RATE_LIMIT_WINDOW) {
        rateLimitMap.set(ip, { count: 1, timestamp: now });
        return true;
    }
    
    if (record.count >= RATE_LIMIT_MAX) return false;
    record.count++;
    return true;
}

// Get ISO week number and year for weekly tracking
function getCurrentWeekYear() {
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const days = Math.floor((now - startOfYear) / (24 * 60 * 60 * 1000));
    const weekNumber = Math.ceil((days + startOfYear.getDay() + 1) / 7);
    return `${now.getFullYear()}-W${String(weekNumber).padStart(2, '0')}`;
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

    // Rate limiting
    const clientIp = req.headers['x-forwarded-for']?.split(',')[0] || 'unknown';
    if (!checkRateLimit(clientIp)) {
        return res.status(429).json({ error: 'Too many requests' });
    }

    try {
        const { action, deviceFingerprint, tier } = req.body;

        if (!deviceFingerprint) {
            return res.status(400).json({ error: 'Missing device fingerprint' });
        }

        const weekYear = getCurrentWeekYear();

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
                    weekYear
                });
            }

            // FREE users - get from database
            const { data, error } = await supabase
                .from('usage_tracking')
                .select('usage_count')
                .eq('device_fingerprint', deviceFingerprint)
                .eq('week_year', weekYear)
                .single();

            const used = data?.usage_count || 0;
            const remaining = Math.max(0, FREE_WEEKLY_LIMIT - used);

            return res.status(200).json({
                success: true,
                tier: 'free',
                used,
                remaining,
                limit: FREE_WEEKLY_LIMIT,
                weekYear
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
                .eq('week_year', weekYear)
                .single();

            const currentUsage = existing?.usage_count || 0;

            // Check if limit reached
            if (currentUsage >= FREE_WEEKLY_LIMIT) {
                return res.status(403).json({
                    success: false,
                    error: 'Weekly limit reached',
                    used: currentUsage,
                    remaining: 0,
                    limit: FREE_WEEKLY_LIMIT
                });
            }

            // Upsert - increment or create
            const { data, error } = await supabase
                .from('usage_tracking')
                .upsert({
                    device_fingerprint: deviceFingerprint,
                    week_year: weekYear,
                    usage_count: currentUsage + 1,
                    updated_at: new Date().toISOString()
                }, {
                    onConflict: 'device_fingerprint,week_year'
                })
                .select()
                .single();

            if (error) {
                console.error('Usage increment error:', error);
                return res.status(500).json({ error: 'Failed to update usage' });
            }

            const newUsage = data.usage_count;
            const remaining = Math.max(0, FREE_WEEKLY_LIMIT - newUsage);

            return res.status(200).json({
                success: true,
                tier: 'free',
                used: newUsage,
                remaining,
                limit: FREE_WEEKLY_LIMIT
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
                .eq('week_year', weekYear)
                .single();

            const used = data?.usage_count || 0;
            const remaining = Math.max(0, FREE_WEEKLY_LIMIT - used);

            return res.status(200).json({
                canGenerate: remaining > 0,
                tier: 'free',
                used,
                remaining,
                limit: FREE_WEEKLY_LIMIT
            });
        }

        return res.status(400).json({ error: 'Invalid action' });

    } catch (error) {
        console.error('Usage API error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
