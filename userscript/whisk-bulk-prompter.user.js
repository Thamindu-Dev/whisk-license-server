// ==UserScript==
// @name         Whisk Bulk Prompter Pro - Licensed
// @namespace    http://tampermonkey.net/
// @version      4.0
// @description  Licensed version with server validation for bulk prompting in Whisk AI
// @author       Your Name
// @match        https://labs.google/fx/tools/whisk*
// @match        https://labs.google.com/fx/tools/whisk*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        GM_notification
// @grant        GM_addStyle
// @connect      *.vercel.app
// @connect      localhost
// ==/UserScript==

(function() {
    'use strict';

    // ==========================================
    // CONFIGURATION - UPDATE AFTER DEPLOYMENT
    // ==========================================
    const LICENSE_API = 'https://your-project.vercel.app/api/validate';
    const DECRYPT_API = 'https://your-project.vercel.app/api/decrypt';
    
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
        ctx.fillText('fingerprint', 2, 2);
        
        const fingerprint = canvas.toDataURL() + 
                          navigator.userAgent + 
                          navigator.language + 
                          screen.width + 'x' + screen.height +
                          new Date().getTimezoneOffset();
        
        // Simple hash function
        let hash = 0;
        for (let i = 0; i < fingerprint.length; i++) {
            const char = fingerprint.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        
        return Math.abs(hash).toString(36) + btoa(fingerprint).substring(0, 16);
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
                            // Cache the validation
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
                        reject('Invalid response from server');
                    }
                },
                onerror: function() {
                    // Try to use cached validation
                    const cache = GM_getValue(STORED_CACHE_KEY);
                    if (cache && (Date.now() - cache.timestamp) < CACHE_DURATION) {
                        resolve({
                            valid: true,
                            payload: cache.payload,
                            encryptedCode: cache.encryptedCode,
                            cached: true
                        });
                    } else {
                        reject('Network error - please check your connection');
                    }
                }
            });
        });
    }

    // ==========================================
    // CODE DECRYPTION & EXECUTION
    // ==========================================
    async function decryptAndRun(encryptedCode) {
        const { iv, encryptedData } = encryptedCode;
        
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'POST',
                url: DECRYPT_API,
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
                        if (data.success && data.code) {
                            // Execute the decrypted code
                            const script = document.createElement('script');
                            script.textContent = data.code;
                            document.head.appendChild(script);
                            resolve();
                        } else {
                            reject('Decryption failed');
                        }
                    } catch (e) {
                        reject('Failed to execute code');
                    }
                },
                onerror: function() {
                    reject('Network error during decryption');
                }
            });
        });
    }

    // ==========================================
    // UI COMPONENTS
    // ==========================================
    function createLicenseModal() {
        const modal = document.createElement('div');
        modal.id = 'whisk-license-modal';
        modal.innerHTML = `
            <div style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.8);z-index:10000;display:flex;align-items:center;justify-content:center;">
                <div style="background:linear-gradient(135deg,#1a1a2e,#16213e);padding:40px;border-radius:16px;width:400px;box-shadow:0 20px 60px rgba(0,0,0,0.5);">
                    <div style="text-align:center;margin-bottom:30px;">
                        <div style="font-size:48px;margin-bottom:10px;">⚡</div>
                        <h2 style="color:#00d9ff;margin:0;font-size:24px;">Whisk Bulk Prompter</h2>
                        <p style="color:#888;margin-top:10px;font-size:14px;">Enter your license key to activate</p>
                    </div>
                    
                    <input type="text" id="whisk-license-input" placeholder="WHISK-PRO-2024-XXXXXXXX" 
                        style="width:100%;padding:15px;background:#0f3460;border:2px solid #0f3460;border-radius:8px;color:#fff;font-size:16px;text-align:center;letter-spacing:2px;box-sizing:border-box;outline:none;transition:border-color 0.3s;"
                        onfocus="this.style.borderColor='#00d9ff'" onblur="this.style.borderColor='#0f3460'">
                    
                    <div id="whisk-license-error" style="color:#e94560;margin-top:10px;text-align:center;font-size:14px;display:none;"></div>
                    
                    <button id="whisk-activate-btn" style="width:100%;padding:15px;margin-top:20px;background:linear-gradient(135deg,#00d9ff,#00ff88);border:none;border-radius:8px;color:#000;font-size:16px;font-weight:bold;cursor:pointer;transition:transform 0.2s,box-shadow 0.2s;"
                        onmouseover="this.style.transform='translateY(-2px)';this.style.boxShadow='0 10px 30px rgba(0,217,255,0.3)'"
                        onmouseout="this.style.transform='none';this.style.boxShadow='none'">
                        🔐 Activate License
                    </button>
                    
                    <div style="margin-top:20px;text-align:center;">
                        <a href="#" style="color:#666;font-size:12px;text-decoration:none;">Don't have a license? Get one here</a>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        // Event listeners
        document.getElementById('whisk-activate-btn').addEventListener('click', handleActivation);
        document.getElementById('whisk-license-input').addEventListener('keypress', function(e) {
            if (e.key === 'Enter') handleActivation();
        });
    }

    function createLoadingOverlay(message) {
        const overlay = document.createElement('div');
        overlay.id = 'whisk-loading-overlay';
        overlay.innerHTML = `
            <div style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.9);z-index:10001;display:flex;flex-direction:column;align-items:center;justify-content:center;">
                <div style="width:50px;height:50px;border:4px solid #0f3460;border-top-color:#00d9ff;border-radius:50%;animation:spin 1s linear infinite;"></div>
                <p id="whisk-loading-text" style="color:#00d9ff;margin-top:20px;font-size:18px;">${message}</p>
            </div>
        `;
        
        // Add animation
        const style = document.createElement('style');
        style.textContent = `@keyframes spin { to { transform: rotate(360deg); } }`;
        document.head.appendChild(style);
        
        document.body.appendChild(overlay);
        return overlay;
    }

    function removeElement(id) {
        const el = document.getElementById(id);
        if (el) el.remove();
    }

    function showError(message) {
        const errorDiv = document.getElementById('whisk-license-error');
        if (errorDiv) {
            errorDiv.textContent = message;
            errorDiv.style.display = 'block';
        }
    }

    // ==========================================
    // ACTIVATION HANDLER
    // ==========================================
    async function handleActivation() {
        const input = document.getElementById('whisk-license-input');
        const licenseKey = input.value.trim().toUpperCase();

        if (!licenseKey) {
            showError('Please enter a license key');
            return;
        }

        // Remove modal, show loading
        removeElement('whisk-license-modal');
        const loading = createLoadingOverlay('🔐 Validating license...');

        try {
            const result = await validateLicense(licenseKey);
            
            // Save license
            GM_setValue(STORED_LICENSE_KEY, licenseKey);
            
            document.getElementById('whisk-loading-text').textContent = '✅ License valid! Loading script...';
            
            // Decrypt and run
            await decryptAndRun(result.encryptedCode);
            
            // Success notification
            GM_notification({
                text: `Tier: ${result.payload.tier.toUpperCase()} | Max Prompts: ${result.payload.maxPrompts}`,
                title: '⚡ Whisk Pro Activated!',
                timeout: 4000
            });

            // Remove loading after a moment
            setTimeout(() => removeElement('whisk-loading-overlay'), 1500);

        } catch (error) {
            removeElement('whisk-loading-overlay');
            createLicenseModal();
            setTimeout(() => showError(error), 100);
            GM_setValue(STORED_LICENSE_KEY, ''); // Clear invalid license
        }
    }

    // ==========================================
    // INITIALIZATION
    // ==========================================
    async function initialize() {
        let licenseKey = GM_getValue(STORED_LICENSE_KEY);

        if (!licenseKey) {
            // No stored license - show modal
            createLicenseModal();
            return;
        }

        // Try to validate stored license
        const loading = createLoadingOverlay('🔐 Validating license...');

        try {
            const result = await validateLicense(licenseKey);
            
            document.getElementById('whisk-loading-text').textContent = '✅ Loading...';
            
            await decryptAndRun(result.encryptedCode);
            
            if (!result.cached) {
                GM_notification({
                    text: `Welcome back! Tier: ${result.payload.tier.toUpperCase()}`,
                    title: '⚡ Whisk Pro',
                    timeout: 3000
                });
            }

            setTimeout(() => removeElement('whisk-loading-overlay'), 1000);

        } catch (error) {
            removeElement('whisk-loading-overlay');
            GM_setValue(STORED_LICENSE_KEY, ''); // Clear failed license
            createLicenseModal();
            setTimeout(() => showError('Session expired. Please re-enter your license.'), 100);
        }
    }

    // Wait for page to fully load
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(initialize, 1500));
    } else {
        setTimeout(initialize, 1500);
    }

})();
