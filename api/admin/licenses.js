// api/admin/licenses.js
import crypto from 'crypto';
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

function generateLicenseKey(tier = 'pro') {
    const prefix = tier.toUpperCase();
    const year = new Date().getFullYear();
    const random = crypto.randomBytes(4).toString('hex').toUpperCase();
    return `WHISK-${prefix}-${year}-${random}`;
}

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') return res.status(200).end();

    const authHeader = req.headers.authorization;
    const token = authHeader?.replace('Bearer ', '');

    if (!verifyAdminToken(token)) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        const { action } = req.query;

        // GET - List licenses or service status
        if (req.method === 'GET') {
            if (action === 'service-status') {
                const { data } = await supabase.from('service_settings').select('*').single();
                return res.status(200).json({ serviceStatus: data });
            }

            const { data: licenses, error } = await supabase
                .from('licenses')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;

            // Get activation counts
            const licensesWithCounts = await Promise.all(licenses.map(async (license) => {
                const { count } = await supabase
                    .from('activations')
                    .select('*', { count: 'exact', head: true })
                    .eq('license_id', license.id)
                    .eq('is_active', true);

                return {
                    licenseKey: license.license_key,
                    email: license.email,
                    tier: license.tier,
                    subscriptionType: license.subscription_type,
                    status: license.status,
                    expiresAt: license.expires_at,
                    maxActivations: license.max_activations,
                    activationCount: count || 0,
                    paymentStatus: license.payment_status,
                    paymentId: license.payment_id,
                    notes: license.notes,
                    createdAt: license.created_at
                };
            }));

            const now = new Date();
            const stats = {
                total: licenses.length,
                pro: licenses.filter(l => l.tier === 'pro').length,
                free: licenses.filter(l => l.tier === 'free').length,
                active: licenses.filter(l => l.status === 'active' && new Date(l.expires_at) > now).length,
                expired: licenses.filter(l => new Date(l.expires_at) < now).length,
                suspended: licenses.filter(l => l.status === 'suspended').length
            };

            return res.status(200).json({ licenses: licensesWithCounts, stats });
        }

        // POST - Create new license
        if (req.method === 'POST') {
            const { email, tier = 'pro', subscriptionType = 'yearly', maxActivations = 3, daysValid = 365, paymentStatus = 'pending', paymentId, notes } = req.body;

            if (!email) {
                return res.status(400).json({ error: 'Email is required' });
            }

            const licenseKey = generateLicenseKey(tier);
            let expiresAt = new Date();
            
            // Set expiry based on subscription type
            if (subscriptionType === 'lifetime') {
                expiresAt = new Date('2099-12-31');
            } else {
                expiresAt.setDate(expiresAt.getDate() + parseInt(daysValid));
            }

            const { data, error } = await supabase.from('licenses').insert({
                license_key: licenseKey,
                email,
                tier,
                subscription_type: subscriptionType,
                max_activations: parseInt(maxActivations),
                expires_at: expiresAt.toISOString().split('T')[0],
                payment_status: paymentStatus,
                payment_id: paymentId,
                notes
            }).select().single();

            if (error) throw error;

            return res.status(201).json({
                success: true,
                message: 'License created successfully',
                license: {
                    licenseKey: data.license_key,
                    email: data.email,
                    tier: data.tier,
                    subscriptionType: data.subscription_type,
                    expiresAt: data.expires_at,
                    maxActivations: data.max_activations
                }
            });
        }

        // PUT - Update license
        if (req.method === 'PUT') {
            const { licenseKey, email, tier, subscriptionType, maxActivations, status, paymentStatus, notes } = req.body;

            if (!licenseKey) {
                return res.status(400).json({ error: 'License key is required' });
            }

            const updates = {};
            if (email) updates.email = email;
            if (tier) updates.tier = tier;
            if (subscriptionType) updates.subscription_type = subscriptionType;
            if (maxActivations) updates.max_activations = parseInt(maxActivations);
            if (status) updates.status = status;
            if (paymentStatus) updates.payment_status = paymentStatus;
            if (notes !== undefined) updates.notes = notes;
            updates.updated_at = new Date().toISOString();

            const { error } = await supabase
                .from('licenses')
                .update(updates)
                .eq('license_key', licenseKey);

            if (error) throw error;

            return res.status(200).json({ success: true, message: 'License updated successfully' });
        }

        // PATCH - License actions
        if (req.method === 'PATCH') {
            const { action, licenseKey, days, paymentStatus, enabled, message } = req.body;

            // Service controls
            if (action === 'toggle-service') {
                const { data: current } = await supabase.from('service_settings').select('enabled').single();
                const { error } = await supabase
                    .from('service_settings')
                    .update({ enabled: !current.enabled, updated_at: new Date().toISOString() })
                    .eq('id', 1);

                if (error) throw error;
                return res.status(200).json({ success: true, serviceEnabled: !current.enabled, message: `Service ${!current.enabled ? 'enabled' : 'disabled'}` });
            }

            if (action === 'maintenance-mode') {
                const { error } = await supabase
                    .from('service_settings')
                    .update({ 
                        maintenance_mode: enabled, 
                        maintenance_message: message,
                        updated_at: new Date().toISOString() 
                    })
                    .eq('id', 1);

                if (error) throw error;
                return res.status(200).json({ success: true, maintenanceMode: enabled });
            }

            // License-specific actions
            if (!licenseKey) {
                return res.status(400).json({ error: 'License key is required' });
            }

            const { data: license } = await supabase
                .from('licenses')
                .select('*')
                .eq('license_key', licenseKey)
                .single();

            if (!license) {
                return res.status(404).json({ error: 'License not found' });
            }

            switch (action) {
                case 'suspend':
                    await supabase.from('licenses').update({ status: 'suspended', updated_at: new Date().toISOString() }).eq('license_key', licenseKey);
                    return res.status(200).json({ success: true, message: 'License suspended' });

                case 'reactivate':
                    await supabase.from('licenses').update({ status: 'active', updated_at: new Date().toISOString() }).eq('license_key', licenseKey);
                    return res.status(200).json({ success: true, message: 'License reactivated' });

                case 'revoke':
                    await supabase.from('licenses').update({ status: 'revoked', updated_at: new Date().toISOString() }).eq('license_key', licenseKey);
                    return res.status(200).json({ success: true, message: 'License revoked' });

                case 'upgrade':
                    await supabase.from('licenses').update({ tier: 'pro', max_activations: 3, updated_at: new Date().toISOString() }).eq('license_key', licenseKey);
                    return res.status(200).json({ success: true, message: 'License upgraded to PRO' });

                case 'downgrade':
                    await supabase.from('licenses').update({ tier: 'free', max_activations: 1, updated_at: new Date().toISOString() }).eq('license_key', licenseKey);
                    return res.status(200).json({ success: true, message: 'License downgraded to FREE' });

                case 'extend':
                    // Extend from current expiry if active, otherwise from today if expired
                    const currentExpiry = new Date(license.expires_at);
                    const today = new Date();
                    const baseDate = currentExpiry < today ? today : currentExpiry;
                    const newExpiry = new Date(baseDate);
                    newExpiry.setDate(newExpiry.getDate() + (parseInt(days) || 30));
                    await supabase.from('licenses').update({ 
                        expires_at: newExpiry.toISOString().split('T')[0], 
                        status: 'active',
                        updated_at: new Date().toISOString() 
                    }).eq('license_key', licenseKey);
                    return res.status(200).json({ success: true, message: `License extended by ${days || 30} days`, newExpiry: newExpiry.toISOString().split('T')[0] });

                case 'set-lifetime':
                    await supabase.from('licenses').update({ 
                        expires_at: '2099-12-31', 
                        subscription_type: 'lifetime',
                        status: 'active',
                        updated_at: new Date().toISOString() 
                    }).eq('license_key', licenseKey);
                    return res.status(200).json({ success: true, message: 'License set to LIFETIME (expires 2099)' });

                case 'clear-activations':
                    await supabase.from('activations').update({ is_active: false }).eq('license_id', license.id);
                    return res.status(200).json({ success: true, message: 'All activations cleared' });

                case 'update-payment':
                    await supabase.from('licenses').update({ payment_status: paymentStatus, updated_at: new Date().toISOString() }).eq('license_key', licenseKey);
                    return res.status(200).json({ success: true, message: `Payment status updated to ${paymentStatus}` });

                default:
                    return res.status(400).json({ error: 'Invalid action' });
            }
        }

        // DELETE - Delete license
        if (req.method === 'DELETE') {
            const { licenseKey, permanent } = req.body;

            if (!licenseKey) {
                return res.status(400).json({ error: 'License key is required' });
            }

            if (permanent) {
                await supabase.from('licenses').delete().eq('license_key', licenseKey);
                return res.status(200).json({ success: true, message: 'License permanently deleted' });
            } else {
                await supabase.from('licenses').update({ status: 'revoked' }).eq('license_key', licenseKey);
                return res.status(200).json({ success: true, message: 'License revoked' });
            }
        }

        return res.status(405).json({ error: 'Method not allowed' });

    } catch (error) {
        console.error('Admin API error:', error);
        return res.status(500).json({ error: 'Server error', details: error.message });
    }
}
