// api/admin/stats.js
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || 'https://xynqpjlwrzwijmesywjp.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
});

function verifyAdminToken(token) {
    const adminSecret = process.env.ADMIN_SECRET || 'admin-secret-change-me';
    return token === adminSecret;
}

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') return res.status(200).end();

    const authHeader = req.headers.authorization;
    const token = authHeader?.replace('Bearer ', '');

    if (!verifyAdminToken(token)) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();

        // Get licenses stats
        const { data: licenses } = await supabase.from('licenses').select('*');
        
        const proLicenses = licenses?.filter(l => l.tier === 'pro') || [];
        const freeLicenses = licenses?.filter(l => l.tier === 'free') || [];
        const activeLicenses = licenses?.filter(l => l.status === 'active' && new Date(l.expires_at) > now) || [];
        const expiredLicenses = licenses?.filter(l => new Date(l.expires_at) < now) || [];

        // Calculate revenue from notes field (LKR values)
        const paidProLicenses = proLicenses.filter(l => l.payment_status === 'paid');
        const totalRevenue = paidProLicenses.reduce((sum, l) => {
            // Parse LKR value from notes field (e.g., "Price: 5000 LKR")
            const match = l.notes?.match(/Price:\s*(\d+)/i);
            return sum + (match ? parseInt(match[1], 10) : 0);
        }, 0);

        // Get validation logs stats
        const { count: todayValidations } = await supabase
            .from('validation_logs')
            .select('*', { count: 'exact', head: true })
            .gte('created_at', today);

        const { count: weekValidations } = await supabase
            .from('validation_logs')
            .select('*', { count: 'exact', head: true })
            .gte('created_at', weekAgo);

        const { count: monthValidations } = await supabase
            .from('validation_logs')
            .select('*', { count: 'exact', head: true })
            .gte('created_at', monthAgo);

        // Get activation stats
        const { count: todayActivations } = await supabase
            .from('activations')
            .select('*', { count: 'exact', head: true })
            .gte('activated_at', today);

        const { count: weekActivations } = await supabase
            .from('activations')
            .select('*', { count: 'exact', head: true })
            .gte('activated_at', weekAgo);

        const { count: monthActivations } = await supabase
            .from('activations')
            .select('*', { count: 'exact', head: true })
            .gte('activated_at', monthAgo);

        // Get chart data (last 7 days)
        const chartLabels = [];
        const chartValidations = [];
        const chartActivations = [];

        for (let i = 6; i >= 0; i--) {
            const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
            const dateStr = date.toISOString().split('T')[0];
            const nextDateStr = new Date(date.getTime() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
            
            chartLabels.push(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()]);

            const { count: dayValidations } = await supabase
                .from('validation_logs')
                .select('*', { count: 'exact', head: true })
                .gte('created_at', dateStr)
                .lt('created_at', nextDateStr);

            const { count: dayActivations } = await supabase
                .from('activations')
                .select('*', { count: 'exact', head: true })
                .gte('activated_at', dateStr)
                .lt('activated_at', nextDateStr);

            chartValidations.push(dayValidations || 0);
            chartActivations.push(dayActivations || 0);
        }

        // Get recent activity
        const { data: recentLogs } = await supabase
            .from('validation_logs')
            .select('*, licenses(license_key, email)')
            .order('created_at', { ascending: false })
            .limit(10);

        const recentActivity = (recentLogs || []).map(log => ({
            type: log.status === 'success' ? 'validation' : 'failed_validation',
            license: log.license_key,
            status: log.status,
            time: new Date(log.created_at).toLocaleString()
        }));

        return res.status(200).json({
            overview: {
                totalLicenses: licenses?.length || 0,
                activeLicenses: activeLicenses.length,
                proLicenses: proLicenses.length,
                freeLicenses: freeLicenses.length,
                expiredLicenses: expiredLicenses.length,
                totalRevenue: totalRevenue
            },
            validations: {
                today: todayValidations || 0,
                thisWeek: weekValidations || 0,
                thisMonth: monthValidations || 0
            },
            activations: {
                today: todayActivations || 0,
                thisWeek: weekActivations || 0,
                thisMonth: monthActivations || 0
            },
            chartData: {
                labels: chartLabels,
                validations: chartValidations,
                activations: chartActivations
            },
            recentActivity: recentActivity
        });

    } catch (error) {
        console.error('Stats API error:', error);
        return res.status(500).json({ error: 'Server error', details: error.message });
    }
}
