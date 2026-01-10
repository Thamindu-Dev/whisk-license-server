// api/admin/licenses.js
// Full Admin API for license management with all controls

import crypto from 'crypto';

// ===========================================
// IN-MEMORY DATABASE (Use MongoDB/PostgreSQL in production)
// ===========================================
let LICENSE_DATABASE = {
    'WHISK-PRO-2024-ABCD1234': {
        email: 'user@example.com',
        tier: 'pro',
        expiresAt: '2027-12-31',
        maxActivations: 3,
        activations: [],
        createdAt: '2024-01-01',
        status: 'active',
        paymentStatus: 'paid',
        paymentId: 'pay_123456',
        notes: ''
    },
    'WHISK-FREE-2024-WXYZ5678': {
        email: 'free@example.com',
        tier: 'free',
        expiresAt: '2026-12-31',
        maxActivations: 1,
        activations: [],
        createdAt: '2024-01-01',
        status: 'active',
        paymentStatus: 'free',
        paymentId: null,
        notes: ''
    }
};

// Service status (global toggle)
let SERVICE_STATUS = {
    enabled: true,
    maintenanceMode: false,
    maintenanceMessage: 'Service is under maintenance. Please try again later.',
    allowedTiers: ['pro', 'free']
};

// Export for other API files
export { LICENSE_DATABASE, SERVICE_STATUS };

// Simple admin authentication
function verifyAdminToken(token) {
    const adminSecret = process.env.ADMIN_SECRET || 'admin-secret-change-me';
    return token === adminSecret;
}

// Generate license key
function generateLicenseKey(tier = 'pro') {
    const prefix = tier.toUpperCase();
    const year = new Date().getFullYear();
    const random = crypto.randomBytes(4).toString('hex').toUpperCase();
    return `WHISK-${prefix}-${year}-${random}`;
}

export default async function handler(req, res) {
    // CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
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

    try {
        const { action } = req.query;

        // ===========================================
        // GET - List all licenses or service status
        // ===========================================
        if (req.method === 'GET') {
            if (action === 'service-status') {
                return res.status(200).json({ serviceStatus: SERVICE_STATUS });
            }

            const licenses = Object.entries(LICENSE_DATABASE).map(([key, data]) => ({
                licenseKey: key,
                ...data,
                activationCount: data.activations?.length || 0
            }));

            const stats = {
                total: licenses.length,
                pro: licenses.filter(l => l.tier === 'pro').length,
                free: licenses.filter(l => l.tier === 'free').length,
                expired: licenses.filter(l => new Date(l.expiresAt) < new Date()).length,
                active: licenses.filter(l => l.status === 'active').length,
                suspended: licenses.filter(l => l.status === 'suspended').length,
                revoked: licenses.filter(l => l.status === 'revoked').length,
                paidCount: licenses.filter(l => l.paymentStatus === 'paid').length,
                pendingPayment: licenses.filter(l => l.paymentStatus === 'pending').length
            };

            return res.status(200).json({ licenses, stats, serviceStatus: SERVICE_STATUS });
        }

        // ===========================================
        // POST - Create new license
        // ===========================================
        if (req.method === 'POST') {
            const { 
                email, 
                tier = 'pro', 
                daysValid = 365, 
                maxActivations = 3,
                paymentStatus = 'pending',
                paymentId = null,
                notes = ''
            } = req.body;

            if (!email) {
                return res.status(400).json({ error: 'Email is required' });
            }

            const licenseKey = generateLicenseKey(tier);
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + parseInt(daysValid));

            LICENSE_DATABASE[licenseKey] = {
                email,
                tier,
                expiresAt: expiresAt.toISOString().split('T')[0],
                maxActivations: parseInt(maxActivations),
                activations: [],
                createdAt: new Date().toISOString(),
                status: 'active',
                paymentStatus: tier === 'free' ? 'free' : paymentStatus,
                paymentId,
                notes
            };

            return res.status(201).json({
                success: true,
                license: {
                    licenseKey,
                    ...LICENSE_DATABASE[licenseKey]
                }
            });
        }

        // ===========================================
        // PUT - Update license
        // ===========================================
        if (req.method === 'PUT') {
            const { licenseKey, email, tier, expiresAt, maxActivations, status, paymentStatus, paymentId, notes } = req.body;

            if (!licenseKey || !LICENSE_DATABASE[licenseKey]) {
                return res.status(404).json({ error: 'License not found' });
            }

            const license = LICENSE_DATABASE[licenseKey];
            if (email !== undefined) license.email = email;
            if (tier !== undefined) license.tier = tier;
            if (expiresAt !== undefined) license.expiresAt = expiresAt;
            if (maxActivations !== undefined) license.maxActivations = parseInt(maxActivations);
            if (status !== undefined) license.status = status;
            if (paymentStatus !== undefined) license.paymentStatus = paymentStatus;
            if (paymentId !== undefined) license.paymentId = paymentId;
            if (notes !== undefined) license.notes = notes;

            return res.status(200).json({
                success: true,
                license: { licenseKey, ...license }
            });
        }

        // ===========================================
        // PATCH - Special actions (suspend, reactivate, etc)
        // ===========================================
        if (req.method === 'PATCH') {
            const { action: patchAction, licenseKey } = req.body;

            // Service controls
            if (patchAction === 'toggle-service') {
                SERVICE_STATUS.enabled = !SERVICE_STATUS.enabled;
                return res.status(200).json({ 
                    success: true, 
                    serviceEnabled: SERVICE_STATUS.enabled,
                    message: SERVICE_STATUS.enabled ? 'Service ENABLED' : 'Service DISABLED'
                });
            }

            if (patchAction === 'maintenance-mode') {
                const { enabled, message } = req.body;
                SERVICE_STATUS.maintenanceMode = enabled;
                if (message) SERVICE_STATUS.maintenanceMessage = message;
                return res.status(200).json({ success: true, maintenanceMode: SERVICE_STATUS.maintenanceMode });
            }

            // License actions
            if (!licenseKey || !LICENSE_DATABASE[licenseKey]) {
                return res.status(404).json({ error: 'License not found' });
            }

            const license = LICENSE_DATABASE[licenseKey];

            if (patchAction === 'suspend') {
                license.status = 'suspended';
                return res.status(200).json({ success: true, message: 'License suspended', license: { licenseKey, ...license } });
            }

            if (patchAction === 'reactivate') {
                license.status = 'active';
                return res.status(200).json({ success: true, message: 'License reactivated', license: { licenseKey, ...license } });
            }

            if (patchAction === 'revoke') {
                license.status = 'revoked';
                return res.status(200).json({ success: true, message: 'License revoked', license: { licenseKey, ...license } });
            }

            if (patchAction === 'clear-activations') {
                license.activations = [];
                return res.status(200).json({ success: true, message: 'All activations cleared', license: { licenseKey, ...license } });
            }

            if (patchAction === 'extend') {
                const { days = 30 } = req.body;
                const currentExpiry = new Date(license.expiresAt);
                currentExpiry.setDate(currentExpiry.getDate() + parseInt(days));
                license.expiresAt = currentExpiry.toISOString().split('T')[0];
                return res.status(200).json({ success: true, message: `Extended by ${days} days`, license: { licenseKey, ...license } });
            }

            if (patchAction === 'update-payment') {
                const { paymentStatus: newPaymentStatus, paymentId: newPaymentId } = req.body;
                if (newPaymentStatus) license.paymentStatus = newPaymentStatus;
                if (newPaymentId) license.paymentId = newPaymentId;
                return res.status(200).json({ success: true, message: 'Payment updated', license: { licenseKey, ...license } });
            }

            if (patchAction === 'upgrade') {
                license.tier = 'pro';
                license.maxActivations = Math.max(license.maxActivations, 3);
                return res.status(200).json({ success: true, message: 'Upgraded to PRO', license: { licenseKey, ...license } });
            }

            if (patchAction === 'downgrade') {
                license.tier = 'free';
                license.maxActivations = 1;
                if (license.activations.length > 1) license.activations = [license.activations[0]];
                return res.status(200).json({ success: true, message: 'Downgraded to FREE', license: { licenseKey, ...license } });
            }

            return res.status(400).json({ error: 'Unknown action' });
        }

        // ===========================================
        // DELETE - Delete license
        // ===========================================
        if (req.method === 'DELETE') {
            const { licenseKey, permanent = false } = req.body;

            if (!licenseKey || !LICENSE_DATABASE[licenseKey]) {
                return res.status(404).json({ error: 'License not found' });
            }

            if (permanent) {
                delete LICENSE_DATABASE[licenseKey];
                return res.status(200).json({ success: true, message: 'License permanently deleted' });
            } else {
                LICENSE_DATABASE[licenseKey].status = 'revoked';
                return res.status(200).json({ success: true, message: 'License revoked' });
            }
        }

        return res.status(405).json({ error: 'Method not allowed' });

    } catch (error) {
        console.error('Admin API error:', error);
        return res.status(500).json({ error: 'Server error' });
    }
}
