// api/admin/stats.js
// Admin API for dashboard statistics

// Simulated analytics data (in production, track real usage)
let USAGE_STATS = {
    totalValidations: 0,
    totalActivations: 0,
    dailyStats: {},
    recentActivity: []
};

// Simple admin authentication
function verifyAdminToken(token) {
    const adminSecret = process.env.ADMIN_SECRET || 'admin-secret-change-me';
    return token === adminSecret;
}

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    // Verify admin token
    const authHeader = req.headers.authorization;
    const token = authHeader?.replace('Bearer ', '');

    if (!verifyAdminToken(token)) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        // Generate sample stats for demo
        const today = new Date().toISOString().split('T')[0];
        
        // Simulated data - in production, pull from database
        const stats = {
            overview: {
                totalLicenses: 127,
                activeLicenses: 89,
                proLicenses: 45,
                freeLicenses: 82,
                expiredLicenses: 12,
                totalRevenue: 4455.00
            },
            validations: {
                today: Math.floor(Math.random() * 50) + 20,
                thisWeek: Math.floor(Math.random() * 300) + 100,
                thisMonth: Math.floor(Math.random() * 1000) + 500
            },
            activations: {
                today: Math.floor(Math.random() * 10) + 2,
                thisWeek: Math.floor(Math.random() * 50) + 10,
                thisMonth: Math.floor(Math.random() * 150) + 50
            },
            chartData: {
                labels: getLast7Days(),
                validations: Array.from({ length: 7 }, () => Math.floor(Math.random() * 100) + 20),
                activations: Array.from({ length: 7 }, () => Math.floor(Math.random() * 20) + 5)
            },
            recentActivity: [
                { type: 'validation', license: 'WHISK-PRO-2024-****1234', time: '2 minutes ago', status: 'success' },
                { type: 'activation', license: 'WHISK-PRO-2024-****5678', time: '15 minutes ago', status: 'success' },
                { type: 'validation', license: 'WHISK-FREE-2024-****9012', time: '1 hour ago', status: 'expired' },
                { type: 'new_license', license: 'WHISK-PRO-2024-****3456', time: '3 hours ago', status: 'created' },
                { type: 'validation', license: 'WHISK-PRO-2024-****7890', time: '5 hours ago', status: 'success' }
            ],
            topUsers: [
                { email: 'power@user.com', validations: 234, tier: 'pro' },
                { email: 'designer@studio.com', validations: 189, tier: 'pro' },
                { email: 'creative@agency.com', validations: 156, tier: 'pro' },
                { email: 'artist@freelance.com', validations: 98, tier: 'pro' },
                { email: 'hobbyist@email.com', validations: 45, tier: 'free' }
            ]
        };

        return res.status(200).json(stats);

    } catch (error) {
        console.error('Stats API error:', error);
        return res.status(500).json({ error: 'Server error' });
    }
}

function getLast7Days() {
    const days = [];
    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        days.push(date.toLocaleDateString('en-US', { weekday: 'short' }));
    }
    return days;
}
