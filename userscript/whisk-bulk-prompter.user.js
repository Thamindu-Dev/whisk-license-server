// ==UserScript==
// @name         Whisk Bulk Prompter Pro - Licensed
// @namespace    http://tampermonkey.net/
// @version      5.1
// @description  Licensed bulk prompting tool for Whisk AI with server-side validation
// @author       Thamindu Dev
// @match        https://labs.google/fx/tools/whisk*
// @match        https://labs.google.com/fx/tools/whisk*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        GM_notification
// @grant        GM_addStyle
// @connect      whisk-license-server-v458.vercel.app
// @connect      *.vercel.app
// @updateURL    https://whisk-license-server-v458.vercel.app/userscript/whisk-bulk-prompter.user.js
// @downloadURL  https://whisk-license-server-v458.vercel.app/userscript/whisk-bulk-prompter.user.js
// ==/UserScript==

(function() {
    'use strict';

    // ==========================================
    // CONFIGURATION - UPDATE WITH YOUR VERCEL URL
    // ==========================================
    const API_BASE = 'https://whisk-license-server-v458.vercel.app';
    const LICENSE_API = `${API_BASE}/api/validate`;
    const DECRYPT_API = `${API_BASE}/api/decrypt`;
    
    const STORED_LICENSE_KEY = 'whisk_license_key';
    const STORED_DEVICE_ID = 'whisk_device_id';
    const STORED_CACHE_KEY = 'whisk_validation_cache';
    const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

    // ==========================================
    // DEVICE FINGERPRINTING
    // ==========================================
    function generateDeviceFingerprint() {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        ctx.textBaseline = 'top';
        ctx.font = '14px Arial';
        ctx.fillText('whisk-fp', 2, 2);
        
        const fp = canvas.toDataURL() + 
            navigator.userAgent + 
            navigator.language + 
            screen.width + 'x' + screen.height +
            new Date().getTimezoneOffset() +
            navigator.hardwareConcurrency;
        
        let hash = 0;
        for (let i = 0; i < fp.length; i++) {
            hash = ((hash << 5) - hash) + fp.charCodeAt(i);
            hash = hash & hash;
        }
        
        return 'WD' + Math.abs(hash).toString(36) + Date.now().toString(36);
    }

    function getDeviceId() {
        let deviceId = GM_getValue(STORED_DEVICE_ID);
        if (!deviceId) {
            deviceId = generateDeviceFingerprint();
            GM_setValue(STORED_DEVICE_ID, deviceId);
        }
        return deviceId;
    }

    // ==========================================
    // LICENSE VALIDATION
    // ==========================================
    async function validateLicense(licenseKey) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'POST',
                url: LICENSE_API,
                headers: { 'Content-Type': 'application/json' },
                data: JSON.stringify({
                    licenseKey: licenseKey,
                    deviceFingerprint: getDeviceId()
                }),
                onload: function(response) {
                    try {
                        const data = JSON.parse(response.responseText);
                        if (data.valid) {
                            GM_setValue(STORED_CACHE_KEY, {
                                timestamp: Date.now(),
                                payload: data.payload,
                                encryptedCode: data.encryptedCode
                            });
                            resolve(data);
                        } else {
                            reject(data.error || 'Invalid license');
                        }
                    } catch (e) {
                        reject('Server error');
                    }
                },
                onerror: function() {
                    const cache = GM_getValue(STORED_CACHE_KEY);
                    if (cache && (Date.now() - cache.timestamp) < CACHE_DURATION) {
                        resolve({ valid: true, payload: cache.payload, encryptedCode: cache.encryptedCode, cached: true });
                    } else {
                        reject('Network error');
                    }
                }
            });
        });
    }

    // ==========================================
    // CODE DECRYPTION & EXECUTION
    // ==========================================
    async function decryptAndRun(encryptedCode) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'POST',
                url: DECRYPT_API,
                headers: { 'Content-Type': 'application/json' },
                data: JSON.stringify({
                    encryptedData: encryptedCode.encryptedData,
                    iv: encryptedCode.iv
                }),
                onload: function(response) {
                    try {
                        const data = JSON.parse(response.responseText);
                        if (data.success && data.code) {
                            const fn = new Function(data.code);
                            fn();
                            resolve();
                        } else {
                            reject('Decryption failed');
                        }
                    } catch (e) {
                        reject('Execution error');
                    }
                },
                onerror: () => reject('Network error')
            });
        });
    }

    // ==========================================
    // UI - LICENSE MODAL
    // ==========================================
    function createLicenseModal() {
        GM_addStyle(`
            #whisk-modal-overlay { position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; }
            #whisk-modal { background:linear-gradient(145deg,#1a1a2e,#16213e);padding:40px;border-radius:20px;width:420px;box-shadow:0 25px 80px rgba(0,217,255,0.15);border:1px solid rgba(0,217,255,0.1); }
            #whisk-modal h2 { color:#00d9ff;margin:0 0 8px 0;font-size:28px;text-align:center; }
            #whisk-modal p { color:#888;margin:0 0 30px 0;text-align:center;font-size:14px; }
            #whisk-modal input { width:100%;padding:16px;background:#0a0a15;border:2px solid #0f3460;border-radius:10px;color:#fff;font-size:15px;text-align:center;letter-spacing:1px;box-sizing:border-box;outline:none;transition:all 0.3s; }
            #whisk-modal input:focus { border-color:#00d9ff;box-shadow:0 0 20px rgba(0,217,255,0.2); }
            #whisk-modal input::placeholder { color:#444; }
            #whisk-modal button { width:100%;padding:16px;margin-top:20px;background:linear-gradient(135deg,#00d9ff,#00ff88);border:none;border-radius:10px;color:#000;font-size:16px;font-weight:600;cursor:pointer;transition:all 0.3s; }
            #whisk-modal button:hover { transform:translateY(-2px);box-shadow:0 15px 40px rgba(0,217,255,0.3); }
            #whisk-error { color:#ff4757;margin-top:15px;text-align:center;font-size:13px;display:none; }
            .whisk-logo { font-size:50px;text-align:center;margin-bottom:15px; }
            @keyframes whisk-spin { to { transform: rotate(360deg); } }
            #whisk-loading { position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.95);z-index:100000;display:flex;flex-direction:column;align-items:center;justify-content:center; }
            #whisk-loading .spinner { width:50px;height:50px;border:3px solid #0f3460;border-top-color:#00d9ff;border-radius:50%;animation:whisk-spin 0.8s linear infinite; }
            #whisk-loading p { color:#00d9ff;margin-top:25px;font-size:16px;font-family:-apple-system,sans-serif; }
        `);

        const modal = document.createElement('div');
        modal.id = 'whisk-modal-overlay';
        modal.innerHTML = `
            <div id="whisk-modal">
                <div class="whisk-logo">⚡</div>
                <h2>Whisk Bulk Prompter</h2>
                <p>Enter your license key to activate</p>
                <input type="text" id="whisk-license-input" placeholder="WHISK-PRO-XXXX-XXXXXXXX" autocomplete="off" spellcheck="false">
                <div id="whisk-error"></div>
                <button id="whisk-activate-btn">🔐 Activate License</button>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('whisk-activate-btn').onclick = handleActivation;
        document.getElementById('whisk-license-input').onkeypress = (e) => { if (e.key === 'Enter') handleActivation(); };
    }

    function showLoading(msg) {
        let el = document.getElementById('whisk-loading');
        if (!el) {
            el = document.createElement('div');
            el.id = 'whisk-loading';
            el.innerHTML = `<div class="spinner"></div><p>${msg}</p>`;
            document.body.appendChild(el);
        } else {
            el.querySelector('p').textContent = msg;
            el.style.display = 'flex';
        }
    }

    function hideLoading() {
        const el = document.getElementById('whisk-loading');
        if (el) el.remove();
    }

    function hideModal() {
        const el = document.getElementById('whisk-modal-overlay');
        if (el) el.remove();
    }

    function showError(msg) {
        const el = document.getElementById('whisk-error');
        if (el) { el.textContent = msg; el.style.display = 'block'; }
    }

    // ==========================================
    // ACTIVATION HANDLER
    // ==========================================
    async function handleActivation() {
        const input = document.getElementById('whisk-license-input');
        const key = input.value.trim().toUpperCase();

        if (!key || key.length < 10) {
            showError('Please enter a valid license key');
            return;
        }

        hideModal();
        showLoading('🔐 Validating license...');

        try {
            const result = await validateLicense(key);
            GM_setValue(STORED_LICENSE_KEY, key);
            
            showLoading('✅ License valid! Loading...');
            await decryptAndRun(result.encryptedCode);
            
            GM_notification({
                text: `${result.payload.tier.toUpperCase()} | ${result.payload.maxPrompts} prompts | Expires: ${result.payload.expiresAt}`,
                title: '⚡ Whisk Pro Activated!',
                timeout: 5000
            });

            setTimeout(hideLoading, 1500);

        } catch (error) {
            hideLoading();
            GM_setValue(STORED_LICENSE_KEY, '');
            createLicenseModal();
            setTimeout(() => showError(typeof error === 'string' ? error : 'Activation failed'), 100);
        }
    }

    // ==========================================
    // INITIALIZATION
    // ==========================================
    async function init() {
        const key = GM_getValue(STORED_LICENSE_KEY);

        if (!key) {
            createLicenseModal();
            return;
        }

        showLoading('🔐 Verifying license...');

        try {
            const result = await validateLicense(key);
            showLoading('✅ Loading...');
            await decryptAndRun(result.encryptedCode);
            
            if (!result.cached) {
                GM_notification({
                    text: `${result.payload.tier.toUpperCase()} tier active`,
                    title: '⚡ Whisk Pro',
                    timeout: 3000
                });
            }
            setTimeout(hideLoading, 1000);

        } catch (error) {
            hideLoading();
            GM_setValue(STORED_LICENSE_KEY, '');
            createLicenseModal();
            setTimeout(() => showError('Session expired. Please re-enter license.'), 100);
        }
    }

    // Start
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(init, 1000));
    } else {
        setTimeout(init, 1000);
    }

})();
