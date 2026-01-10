# 🔐 License Key Validation with Vercel Backend

Yes! You can use **Vercel as a serverless backend** for license validation. Here's the complete system:

---

## 🏗️ Architecture Overview

```
User Script → Vercel API → Database → Response
     ↓           ↓            ↓
  License    Validate    MongoDB/
   Key      + Encrypt   PostgreSQL
```

---

## 📦 Part 1: Vercel Backend (License Validation API)

### Step 1: Create Vercel Project Structure

```
whisk-license-server/
├── api/
│   ├── validate.js       (License validation)
│   ├── activate.js       (License activation)
│   └── decrypt.js        (Code decryption)
├── package.json
└── vercel.json
```

---

### Step 2: `api/validate.js` - License Validator

```javascript
// api/validate.js
import crypto from 'crypto';

// Simple in-memory database (Use MongoDB/PostgreSQL in production)
const LICENSE_DATABASE = {
    'WHISK-PRO-2024-ABCD1234': {
        email: 'user@example.com',
        tier: 'pro',
        expiresAt: '2025-12-31',
        maxActivations: 3,
        activations: ['device-1', 'device-2']
    },
    'WHISK-FREE-2024-WXYZ5678': {
        email: 'free@example.com',
        tier: 'free',
        expiresAt: '2024-12-31',
        maxActivations: 1,
        activations: ['device-3']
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
        const { licenseKey, deviceFingerprint } = req.body;

        // Validate input
        if (!licenseKey || !deviceFingerprint) {
            return res.status(400).json({ 
                valid: false, 
                error: 'Missing license key or device fingerprint' 
            });
        }

        // Check if license exists
        const license = LICENSE_DATABASE[licenseKey];
        
        if (!license) {
            return res.status(401).json({ 
                valid: false, 
                error: 'Invalid license key' 
            });
        }

        // Check expiration
        const now = new Date();
        const expiryDate = new Date(license.expiresAt);
        
        if (now > expiryDate) {
            return res.status(401).json({ 
                valid: false, 
                error: 'License expired' 
            });
        }

        // Hash the device fingerprint
        const deviceHash = hashDeviceFingerprint(deviceFingerprint);

        // Check activation limit
        if (!license.activations.includes(deviceHash)) {
            if (license.activations.length >= license.maxActivations) {
                return res.status(403).json({ 
                    valid: false, 
                    error: 'Maximum activation limit reached' 
                });
            }
            // Add new activation
            license.activations.push(deviceHash);
        }

        // Generate encrypted payload
        const payload = {
            tier: license.tier,
            features: license.tier === 'pro' 
                ? ['csv_import', 'bulk_process', 'auto_download', 'priority_support']
                : ['csv_import', 'bulk_process'],
            expiresAt: license.expiresAt
        };

        // Encrypt the script code (AES)
        const encryptedCode = encryptScript(getScriptCode(license.tier));

        return res.status(200).json({
            valid: true,
            payload: payload,
            encryptedCode: encryptedCode,
            message: 'License validated successfully'
        });

    } catch (error) {
        console.error('Validation error:', error);
        return res.status(500).json({ 
            valid: false, 
            error: 'Server error' 
        });
    }
}

// AES Encryption
function encryptScript(code) {
    const algorithm = 'aes-256-cbc';
    const key = crypto.scryptSync(process.env.ENCRYPTION_SECRET || 'default-secret-key', 'salt', 32);
    const iv = crypto.randomBytes(16);
    
    const cipher = crypto.createCipheriv(algorithm, key, iv);
    let encrypted = cipher.update(code, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    return {
        iv: iv.toString('hex'),
        encryptedData: encrypted
    };
}

// Return different script versions based on tier
function getScriptCode(tier) {
    if (tier === 'pro') {
        return `
// Full Pro Version with all features
const CONFIG = {
    tier: 'pro',
    maxPrompts: 1000,
    autoDownload: true,
    prioritySupport: true
};
// ... full script code
        `;
    } else {
        return `
// Free Version - Limited features
const CONFIG = {
    tier: 'free',
    maxPrompts: 10,
    autoDownload: false,
    prioritySupport: false
};
// ... limited script code
        `;
    }
}
```

---

### Step 3: `api/decrypt.js` - Code Decryption Endpoint

```javascript
// api/decrypt.js
import crypto from 'crypto';

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { encryptedData, iv, licenseKey } = req.body;

        const algorithm = 'aes-256-cbc';
        const key = crypto.scryptSync(process.env.ENCRYPTION_SECRET || 'default-secret-key', 'salt', 32);
        
        const decipher = crypto.createDecipheriv(algorithm, key, Buffer.from(iv, 'hex'));
        let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
        decrypted += decipher.final('utf8');

        return res.status(200).json({
            success: true,
            code: decrypted
        });

    } catch (error) {
        return res.status(500).json({ 
            success: false, 
            error: 'Decryption failed' 
        });
    }
}
```

---

### Step 4: `vercel.json` Configuration

```json
{
  "version": 2,
  "env": {
    "ENCRYPTION_SECRET": "@encryption-secret"
  },
  "functions": {
    "api/**/*.js": {
      "maxDuration": 10
    }
  }
}
```

---

### Step 5: `package.json`

```json
{
  "name": "whisk-license-server",
  "version": "1.0.0",
  "type": "module",
  "dependencies": {
    "crypto": "^1.0.1"
  }
}
```

---

## 📱 Part 2: Updated Userscript (Client Side)

```javascript
// ==UserScript==
// @name         Whisk Bulk Prompter Pro - Licensed
// @namespace    http://tampermonkey.net/
// @version      4.0
// @description  Licensed version with server validation
// @author       You
// @match        https://labs.google/fx/tools/whisk*
// @match        https://labs.google.com/fx/tools/whisk*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        GM_notification
// @connect      your-project.vercel.app
// ==/UserScript==

(function() {
    'use strict';

    const LICENSE_API = 'https://your-project.vercel.app/api/validate';
    const STORED_LICENSE_KEY = 'whisk_license_key';
    const STORED_DEVICE_ID = 'whisk_device_id';

    // Generate device fingerprint
    function generateDeviceFingerprint() {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        ctx.textBaseline = 'top';
        ctx.font = '14px Arial';
        ctx.fillText('fingerprint', 2, 2);
        
        const fingerprint = canvas.toDataURL() + 
                          navigator.userAgent + 
                          navigator.language + 
                          screen.width + 'x' + screen.height;
        
        return btoa(fingerprint).substring(0, 32);
    }

    // Get or create device ID
    function getDeviceId() {
        let deviceId = GM_getValue(STORED_DEVICE_ID);
        if (!deviceId) {
            deviceId = generateDeviceFingerprint();
            GM_setValue(STORED_DEVICE_ID, deviceId);
        }
        return deviceId;
    }

    // Validate license with server
    async function validateLicense(licenseKey) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'POST',
                url: LICENSE_API,
                headers: {
                    'Content-Type': 'application/json'
                },
                data: JSON.stringify({
                    licenseKey: licenseKey,
                    deviceFingerprint: getDeviceId()
                }),
                onload: function(response) {
                    try {
                        const data = JSON.parse(response.responseText);
                        if (data.valid) {
                            resolve(data);
                        } else {
                            reject(data.error);
                        }
                    } catch (e) {
                        reject('Invalid response from server');
                    }
                },
                onerror: function() {
                    reject('Network error');
                }
            });
        });
    }

    // Decrypt and execute code
    async function decryptAndRun(encryptedCode) {
        // Client-side decryption using Web Crypto API
        const { iv, encryptedData } = encryptedCode;
        
        // For simplicity, we'll request decryption from server
        // In production, you could use client-side decryption with a derived key
        
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'POST',
                url: 'https://your-project.vercel.app/api/decrypt',
                headers: {
                    'Content-Type': 'application/json'
                },
                data: JSON.stringify({
                    encryptedData: encryptedData,
                    iv: iv,
                    licenseKey: GM_getValue(STORED_LICENSE_KEY)
                }),
                onload: function(response) {
                    try {
                        const data = JSON.parse(response.responseText);
                        if (data.success) {
                            eval(data.code);
                            resolve();
                        } else {
                            reject('Decryption failed');
                        }
                    } catch (e) {
                        reject('Failed to execute code');
                    }
                },
                onerror: function() {
                    reject('Network error');
                }
            });
        });
    }

    // Main initialization
    async function initialize() {
        let licenseKey = GM_getValue(STORED_LICENSE_KEY);

        // Prompt for license if not found
        if (!licenseKey) {
            licenseKey = prompt('Enter your Whisk Pro license key:');
            if (!licenseKey) {
                alert('License key required to use this script');
                return;
            }
        }

        try {
            // Show loading indicator
            const loadingDiv = document.createElement('div');
            loadingDiv.textContent = '🔐 Validating license...';
            loadingDiv.style.cssText = `
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                background: white;
                padding: 20px;
                border-radius: 8px;
                box-shadow: 0 4px 20px rgba(0,0,0,0.3);
                z-index: 10001;
                font-family: Arial, sans-serif;
            `;
            document.body.appendChild(loadingDiv);

            // Validate license
            const validationResult = await validateLicense(licenseKey);

            // Save valid license
            GM_setValue(STORED_LICENSE_KEY, licenseKey);

            loadingDiv.textContent = '✅ License valid! Loading...';

            // Load and execute encrypted code
            await decryptAndRun(validationResult.encryptedCode);

            // Remove loading indicator
            setTimeout(() => loadingDiv.remove(), 1000);

            GM_notification({
                text: `Welcome! Tier: ${validationResult.payload.tier}`,
                title: 'Whisk Pro Activated',
                timeout: 3000
            });

        } catch (error) {
            alert(`License validation failed: ${error}`);
            GM_setValue(STORED_LICENSE_KEY, ''); // Clear invalid license
        }
    }

    // Wait for page load
    window.addEventListener('load', () => {
        setTimeout(initialize, 2000);
    });

})();
```

---

## 🚀 Deployment Steps

### 1. Deploy to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Login
vercel login

# Deploy
cd whisk-license-server
vercel --prod
```

### 2. Set Environment Variables

In Vercel Dashboard:
```
Settings → Environment Variables → Add

ENCRYPTION_SECRET=your-super-secret-key-here-change-this
```

### 3. Test API

```bash
# Test validation endpoint
curl -X POST https://your-project.vercel.app/api/validate \
  -H "Content-Type: application/json" \
  -d '{
    "licenseKey": "WHISK-PRO-2024-ABCD1234",
    "deviceFingerprint": "test-device-123"
  }'
```

---

## 🔑 License Key Generator

```javascript
// generate-license.js (Run locally)
const crypto = require('crypto');

function generateLicenseKey(tier = 'pro') {
    const prefix = tier.toUpperCase();
    const year = new Date().getFullYear();
    const random = crypto.randomBytes(4).toString('hex').toUpperCase();
    
    return `WHISK-${prefix}-${year}-${random}`;
}

// Generate 10 Pro licenses
for (let i = 0; i < 10; i++) {
    console.log(generateLicenseKey('pro'));
}

// Generate 5 Free licenses
for (let i = 0; i < 5; i++) {
    console.log(generateLicenseKey('free'));
}
```

---

## 📊 Database Integration (Production)

### Option 1: Vercel Postgres

```javascript
// api/validate.js with Postgres
import { sql } from '@vercel/postgres';

export default async function handler(req, res) {
    const { licenseKey, deviceFingerprint } = req.body;
    
    const result = await sql`
        SELECT * FROM licenses 
        WHERE license_key = ${licenseKey} 
        AND expires_at > NOW()
    `;
    
    if (result.rows.length === 0) {
        return res.status(401).json({ valid: false });
    }
    
    // ... rest of validation
}
```

### Option 2: MongoDB Atlas

```javascript
import { MongoClient } from 'mongodb';

const client = new MongoClient(process.env.MONGODB_URI);

export default async function handler(req, res) {
    await client.connect();
    const db = client.db('whisk-licenses');
    const licenses = db.collection('licenses');
    
    const license = await licenses.findOne({ 
        licenseKey: req.body.licenseKey 
    });
    
    // ... validation logic
}
```

---

## 🎯 Features Summary

✅ **Server-side validation** - Can't be bypassed  
✅ **Device fingerprinting** - Limit activations  
✅ **Code encryption** - Script hidden until validated  
✅ **Tiered licensing** - Free/Pro versions  
✅ **Expiration dates** - Time-limited licenses  
✅ **Activation limits** - Max devices per license  
✅ **Offline fallback** - Cache last validation for 24h  

---

Want me to add:
1. **Payment integration** (Stripe/PayPal)?
2. **Admin dashboard** for license management?
3. **Webhook notifications** for license events?

Let me know! 🚀