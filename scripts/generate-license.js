// scripts/generate-license.js
// Run with: node scripts/generate-license.js

const crypto = require('crypto');

/**
 * Generate a formatted license key
 * @param {string} tier - 'pro' or 'free'
 * @returns {string} License key in format WHISK-TIER-YEAR-XXXXXXXX
 */
function generateLicenseKey(tier = 'pro') {
    const prefix = tier.toUpperCase();
    const year = new Date().getFullYear();
    const random = crypto.randomBytes(4).toString('hex').toUpperCase();
    
    return `WHISK-${prefix}-${year}-${random}`;
}

/**
 * Generate a license record for database
 * @param {string} tier - 'pro' or 'free'
 * @param {string} email - User email
 * @param {number} daysValid - Days until expiration
 * @param {number} maxActivations - Maximum device activations
 */
function generateLicenseRecord(tier = 'pro', email = '', daysValid = 365, maxActivations = 3) {
    const key = generateLicenseKey(tier);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + daysValid);
    
    return {
        licenseKey: key,
        email: email,
        tier: tier,
        expiresAt: expiresAt.toISOString().split('T')[0],
        maxActivations: maxActivations,
        activations: [],
        createdAt: new Date().toISOString()
    };
}

// ==========================================
// GENERATE SAMPLE LICENSES
// ==========================================

console.log('==========================================');
console.log('🔑 WHISK LICENSE KEY GENERATOR');
console.log('==========================================\n');

// Generate Pro licenses
console.log('📦 PRO LICENSES (1000 prompts, 3 devices, 1 year):');
console.log('------------------------------------------');
for (let i = 0; i < 5; i++) {
    const license = generateLicenseRecord('pro', `pro-user-${i + 1}@example.com`, 365, 3);
    console.log(`Key: ${license.licenseKey}`);
    console.log(`  Email: ${license.email}`);
    console.log(`  Expires: ${license.expiresAt}`);
    console.log('');
}

console.log('\n📦 FREE LICENSES (10 prompts, 1 device, 30 days):');
console.log('------------------------------------------');
for (let i = 0; i < 3; i++) {
    const license = generateLicenseRecord('free', `free-user-${i + 1}@example.com`, 30, 1);
    console.log(`Key: ${license.licenseKey}`);
    console.log(`  Email: ${license.email}`);
    console.log(`  Expires: ${license.expiresAt}`);
    console.log('');
}

// Export for use as module
console.log('\n==========================================');
console.log('📋 DATABASE FORMAT (copy to validate.js):');
console.log('==========================================\n');

const sampleLicenses = {};
for (let i = 0; i < 3; i++) {
    const proLicense = generateLicenseRecord('pro', `customer${i + 1}@example.com`, 365, 3);
    sampleLicenses[proLicense.licenseKey] = {
        email: proLicense.email,
        tier: proLicense.tier,
        expiresAt: proLicense.expiresAt,
        maxActivations: proLicense.maxActivations,
        activations: []
    };
}

console.log('const LICENSE_DATABASE = ' + JSON.stringify(sampleLicenses, null, 4) + ';');

console.log('\n==========================================');
console.log('✅ Generation complete!');
console.log('==========================================');
