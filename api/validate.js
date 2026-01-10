// api/validate.js
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

// Supabase client
const supabaseUrl = process.env.SUPABASE_URL || 'https://xynqpjlwrzwijmesywjp.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
});

// Generate device fingerprint hash
function hashDeviceFingerprint(fingerprint) {
    return crypto.createHash('sha256').update(fingerprint).digest('hex');
}

// AES Encryption
function encryptScript(code) {
    const algorithm = 'aes-256-cbc';
    const key = crypto.scryptSync(process.env.ENCRYPTION_SECRET || 'default-secret-key-change-me', 'salt', 32);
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
// WHISK BULK PROMPTER PRO
(function() {
    'use strict';
    const CONFIG = {
        tier: 'pro',
        maxPrompts: 1000,
        minDelay: 25000,
        maxDelay: 35000,
        retryAttempts: 3,
        inputSelectors: [
            "textarea[placeholder*='Describe']",
            "textarea[placeholder*='describe']",
            "textarea[aria-label*='prompt']",
            "textarea[aria-label*='Prompt']",
            "textarea.prompt-input",
            "textarea",
            "input[type='text']"
        ],
        buttonSelectors: [
            "button[aria-label*='Generate']",
            "button[aria-label*='generate']",
            "button[type='submit']",
            "button.generate-button",
            "button.submit-button"
        ]
    };
    
    let prompts = [], currentIndex = 0, isRunning = false, results = [];
    let logPanel, progressBar;

    // Utility
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const randomDelay = () => Math.floor(Math.random() * (CONFIG.maxDelay - CONFIG.minDelay + 1)) + CONFIG.minDelay;

    function log(msg, type = 'info') {
        const colors = { info: '#2196F3', success: '#4CAF50', error: '#F44336', warning: '#FF9800' };
        console.log('[Whisk PRO] ' + msg);
        if (logPanel) {
            const entry = document.createElement('div');
            entry.style.color = colors[type] || '#fff';
            entry.textContent = '[' + new Date().toLocaleTimeString() + '] ' + msg;
            logPanel.appendChild(entry);
            logPanel.scrollTop = logPanel.scrollHeight;
        }
    }

    function updateProgress() {
        if (progressBar && prompts.length > 0) {
            const percent = ((currentIndex / prompts.length) * 100).toFixed(1);
            progressBar.style.width = percent + '%';
            document.getElementById('whisk-status').textContent = currentIndex + '/' + prompts.length + ' (' + percent + '%)';
        }
    }

    // Find element with fallback to text search
    function findElement(selectors, searchText = null) {
        for (let selector of selectors) {
            try {
                const elem = document.querySelector(selector);
                if (elem) { log('Found: ' + selector, 'success'); return elem; }
            } catch (e) { continue; }
        }
        if (searchText) {
            const buttons = document.querySelectorAll('button');
            for (let btn of buttons) {
                const text = btn.textContent.toLowerCase().trim();
                if (text.includes('generate') || text.includes('create') || text.includes('submit')) {
                    log('Found button by text: ' + btn.textContent, 'success');
                    return btn;
                }
            }
        }
        return null;
    }

    // React-compatible input setter
    function setReactValue(element, value) {
        let prototype = element.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        const nativeSetter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
        if (nativeSetter) nativeSetter.call(element, value);
        else element.value = value;
        ['input', 'change', 'keydown', 'keyup', 'blur'].forEach(evt => {
            element.dispatchEvent(new Event(evt, { bubbles: true }));
        });
    }

    function createUI() {
        const existing = document.getElementById('whisk-bulk-panel');
        if (existing) existing.remove();

        const panel = document.createElement('div');
        panel.id = 'whisk-bulk-panel';
        panel.innerHTML = \`
            <div style="position:fixed;top:10px;right:10px;width:400px;background:#1a1a2e;border-radius:12px;padding:20px;box-shadow:0 8px 32px rgba(0,0,0,0.3);z-index:10000;font-family:Arial,sans-serif;color:#fff;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:15px;">
                    <div style="display:flex;align-items:center;gap:10px;">
                        <h3 style="margin:0;color:#00d9ff;">⚡ Whisk Bulk Prompter</h3>
                        <span style="background:#00d9ff;color:#000;padding:2px 8px;border-radius:4px;font-size:12px;">PRO</span>
                    </div>
                    <button id="whisk-close" style="background:none;border:none;color:#00d9ff;font-size:20px;cursor:pointer;">✕</button>
                </div>
                <textarea id="whisk-prompts" placeholder="Enter prompts (one per line)..." style="width:100%;height:120px;background:#16213e;border:1px solid #0f3460;border-radius:8px;padding:10px;color:#fff;resize:vertical;box-sizing:border-box;"></textarea>
                <div style="margin:10px 0;">
                    <label style="display:block;margin-bottom:5px;color:#888;font-size:12px;">Or import CSV:</label>
                    <input type="file" id="whisk-csv" accept=".csv,.txt" style="width:100%;padding:8px;background:#16213e;border:1px solid #0f3460;border-radius:8px;color:#fff;box-sizing:border-box;">
                </div>
                <div id="whisk-progress" style="margin:15px 0;">
                    <div style="background:#16213e;border-radius:8px;overflow:hidden;height:20px;"><div id="whisk-progress-bar" style="height:100%;background:linear-gradient(90deg,#00d9ff,#00ff88);width:0%;transition:width 0.3s;"></div></div>
                    <div id="whisk-status" style="text-align:center;margin-top:5px;color:#888;font-size:12px;">0/0 (0%)</div>
                </div>
                <div style="display:flex;gap:10px;">
                    <button id="whisk-start" style="flex:1;padding:12px;background:linear-gradient(135deg,#00d9ff,#00ff88);border:none;border-radius:8px;color:#000;font-weight:bold;cursor:pointer;">▶ Start</button>
                    <button id="whisk-stop" style="flex:1;padding:12px;background:#e94560;border:none;border-radius:8px;color:#fff;font-weight:bold;cursor:pointer;display:none;">⏹ Stop</button>
                    <button id="whisk-clear" style="padding:12px;background:#e94560;border:none;border-radius:8px;color:#fff;cursor:pointer;">🗑</button>
                    <button id="whisk-export" style="padding:12px;background:#0f3460;border:none;border-radius:8px;color:#fff;cursor:pointer;">📥</button>
                </div>
                <div id="whisk-log" style="margin-top:15px;max-height:120px;overflow-y:auto;font-size:11px;background:#000;padding:8px;border-radius:6px;"></div>
            </div>
        \`;
        document.body.appendChild(panel);
        
        logPanel = document.getElementById('whisk-log');
        progressBar = document.getElementById('whisk-progress-bar');
        
        document.getElementById('whisk-start').addEventListener('click', startProcess);
        document.getElementById('whisk-stop').addEventListener('click', stopProcess);
        document.getElementById('whisk-clear').addEventListener('click', () => {
            document.getElementById('whisk-prompts').value = '';
            logPanel.innerHTML = '';
            results = []; currentIndex = 0;
            updateProgress();
            log('Cleared', 'info');
        });
        document.getElementById('whisk-export').addEventListener('click', exportResults);
        document.getElementById('whisk-csv').addEventListener('change', handleCSV);
        document.getElementById('whisk-close').addEventListener('click', () => panel.remove());
        
        log('Whisk PRO Ready - Load CSV or enter prompts', 'success');
    }

    function handleCSV(e) {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
            const lines = evt.target.result.split(/\\r?\\n/).filter(l => l.trim());
            const hasHeader = lines[0]?.toLowerCase().includes('prompt');
            const data = hasHeader ? lines.slice(1) : lines;
            document.getElementById('whisk-prompts').value = data.join('\\n');
            log('Loaded ' + data.length + ' prompts from CSV', 'success');
        };
        reader.readAsText(file);
    }

    async function startProcess() {
        prompts = document.getElementById('whisk-prompts').value.split('\\n').filter(p => p.trim());
        if (prompts.length === 0) { alert('Enter at least one prompt'); return; }
        if (prompts.length > CONFIG.maxPrompts) { alert('Max ' + CONFIG.maxPrompts + ' prompts'); return; }
        
        isRunning = true; results = []; currentIndex = 0;
        document.getElementById('whisk-start').style.display = 'none';
        document.getElementById('whisk-stop').style.display = 'block';
        
        await processQueue();
    }

    function stopProcess() {
        isRunning = false;
        document.getElementById('whisk-start').style.display = 'block';
        document.getElementById('whisk-stop').style.display = 'none';
        log('Stopped', 'warning');
    }

    async function processQueue() {
        if (!isRunning || currentIndex >= prompts.length) {
            if (currentIndex >= prompts.length) {
                log('✅ All done! ' + results.filter(r => r.status === 'success').length + '/' + results.length + ' successful', 'success');
            }
            stopProcess();
            return;
        }

        const prompt = prompts[currentIndex];
        log('Processing [' + (currentIndex + 1) + '/' + prompts.length + ']: ' + prompt.substring(0, 40) + '...', 'info');
        updateProgress();

        let attempts = 0;
        while (attempts < CONFIG.retryAttempts) {
            try {
                const inputField = findElement(CONFIG.inputSelectors);
                const submitBtn = findElement(CONFIG.buttonSelectors, true);

                if (!inputField) throw new Error('Input field not found');
                if (!submitBtn) throw new Error('Submit button not found');

                setReactValue(inputField, '');
                await sleep(300);
                setReactValue(inputField, prompt);
                await sleep(1000);

                submitBtn.click();
                log('✓ Generated', 'success');
                results.push({ prompt, status: 'success' });

                const waitTime = randomDelay();
                log('⏳ Waiting ' + (waitTime/1000).toFixed(0) + 's...', 'info');
                await sleep(waitTime);

                currentIndex++;
                updateProgress();
                processQueue();
                return;

            } catch (error) {
                attempts++;
                log('Attempt ' + attempts + ' failed: ' + error.message, 'error');
                if (attempts >= CONFIG.retryAttempts) {
                    log('⏭️ Skipping', 'warning');
                    results.push({ prompt, status: 'error', error: error.message });
                    currentIndex++;
                    updateProgress();
                    processQueue();
                    return;
                }
                await sleep(3000);
            }
        }
    }

    function exportResults() {
        if (results.length === 0) { alert('No results'); return; }
        const csv = 'Prompt,Status,Error\\n' + results.map(r => '"' + r.prompt.replace(/"/g, '""') + '","' + r.status + '","' + (r.error || '') + '"').join('\\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'whisk-results-' + Date.now() + '.csv';
        a.click();
    }

    // Initialize after page load
    setTimeout(createUI, 2000);
})();
        `;
    } else {
        return `
// WHISK BULK PROMPTER FREE
(function() {
    'use strict';
    const CONFIG = {
        tier: 'free',
        maxPrompts: 10,
        minDelay: 30000,
        maxDelay: 40000,
        retryAttempts: 3,
        inputSelectors: [
            "textarea[placeholder*='Describe']",
            "textarea[placeholder*='describe']",
            "textarea[aria-label*='prompt']",
            "textarea",
            "input[type='text']"
        ],
        buttonSelectors: [
            "button[aria-label*='Generate']",
            "button[aria-label*='generate']",
            "button[type='submit']"
        ]
    };
    
    let prompts = [], currentIndex = 0, isRunning = false;

    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const randomDelay = () => Math.floor(Math.random() * (CONFIG.maxDelay - CONFIG.minDelay + 1)) + CONFIG.minDelay;

    function findElement(selectors, searchText = null) {
        for (let selector of selectors) {
            try {
                const elem = document.querySelector(selector);
                if (elem) return elem;
            } catch (e) { continue; }
        }
        if (searchText) {
            const buttons = document.querySelectorAll('button');
            for (let btn of buttons) {
                const text = btn.textContent.toLowerCase().trim();
                if (text.includes('generate') || text.includes('create')) return btn;
            }
        }
        return null;
    }

    function setReactValue(element, value) {
        let prototype = element.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        const nativeSetter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
        if (nativeSetter) nativeSetter.call(element, value);
        else element.value = value;
        ['input', 'change', 'keydown', 'keyup', 'blur'].forEach(evt => {
            element.dispatchEvent(new Event(evt, { bubbles: true }));
        });
    }

    function createUI() {
        const existing = document.getElementById('whisk-bulk-panel');
        if (existing) existing.remove();

        const panel = document.createElement('div');
        panel.id = 'whisk-bulk-panel';
        panel.innerHTML = \`
            <div style="position:fixed;top:10px;right:10px;width:350px;background:#1a1a2e;border-radius:12px;padding:20px;box-shadow:0 8px 32px rgba(0,0,0,0.3);z-index:10000;font-family:Arial,sans-serif;color:#fff;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:15px;">
                    <div style="display:flex;align-items:center;gap:10px;">
                        <h3 style="margin:0;color:#888;">⚡ Whisk Bulk Prompter</h3>
                        <span style="background:#444;color:#fff;padding:2px 8px;border-radius:4px;font-size:12px;">FREE</span>
                    </div>
                    <button id="whisk-close" style="background:none;border:none;color:#888;font-size:20px;cursor:pointer;">✕</button>
                </div>
                <textarea id="whisk-prompts" placeholder="Enter prompts (max 10)..." style="width:100%;height:100px;background:#16213e;border:1px solid #0f3460;border-radius:8px;padding:10px;color:#fff;resize:none;box-sizing:border-box;"></textarea>
                <p style="color:#666;font-size:11px;margin:10px 0;">Free: Max 10 prompts. <a href="#" style="color:#00d9ff;">Upgrade to PRO</a></p>
                <div id="whisk-progress" style="margin:10px 0;">
                    <div style="background:#16213e;border-radius:8px;overflow:hidden;height:16px;"><div id="whisk-progress-bar" style="height:100%;background:#666;width:0%;transition:width 0.3s;"></div></div>
                    <div id="whisk-status" style="text-align:center;margin-top:5px;color:#888;font-size:11px;">0/0</div>
                </div>
                <div style="display:flex;gap:10px;">
                    <button id="whisk-start" style="flex:1;padding:12px;background:#444;border:none;border-radius:8px;color:#fff;font-weight:bold;cursor:pointer;">▶ Start</button>
                    <button id="whisk-stop" style="flex:1;padding:12px;background:#e94560;border:none;border-radius:8px;color:#fff;font-weight:bold;cursor:pointer;display:none;">⏹ Stop</button>
                    <button id="whisk-clear" style="padding:12px;background:#e94560;border:none;border-radius:8px;color:#fff;cursor:pointer;">🗑</button>
                </div>
            </div>
        \`;
        document.body.appendChild(panel);
        
        document.getElementById('whisk-start').addEventListener('click', startProcess);
        document.getElementById('whisk-stop').addEventListener('click', stopProcess);
        document.getElementById('whisk-clear').addEventListener('click', () => {
            document.getElementById('whisk-prompts').value = '';
            currentIndex = 0;
            updateProgress();
        });
        document.getElementById('whisk-close').addEventListener('click', () => panel.remove());
        
        console.log('Whisk FREE Ready');
    }

    function updateProgress() {
        const pct = prompts.length > 0 ? ((currentIndex / prompts.length) * 100).toFixed(0) : 0;
        document.getElementById('whisk-progress-bar').style.width = pct + '%';
        document.getElementById('whisk-status').textContent = currentIndex + '/' + prompts.length;
    }

    async function startProcess() {
        prompts = document.getElementById('whisk-prompts').value.split('\\n').filter(p => p.trim()).slice(0, CONFIG.maxPrompts);
        if (prompts.length === 0) { alert('Enter at least one prompt'); return; }
        
        isRunning = true; currentIndex = 0;
        document.getElementById('whisk-start').style.display = 'none';
        document.getElementById('whisk-stop').style.display = 'block';
        
        await processQueue();
    }

    function stopProcess() {
        isRunning = false;
        document.getElementById('whisk-start').style.display = 'block';
        document.getElementById('whisk-stop').style.display = 'none';
    }

    async function processQueue() {
        if (!isRunning || currentIndex >= prompts.length) {
            stopProcess();
            return;
        }

        const prompt = prompts[currentIndex];
        console.log('Processing [' + (currentIndex + 1) + '/' + prompts.length + ']:', prompt);
        updateProgress();

        try {
            const inputField = findElement(CONFIG.inputSelectors);
            const submitBtn = findElement(CONFIG.buttonSelectors, true);

            if (!inputField) throw new Error('Input not found');
            if (!submitBtn) throw new Error('Button not found');

            setReactValue(inputField, '');
            await sleep(300);
            setReactValue(inputField, prompt);
            await sleep(1000);

            submitBtn.click();
            console.log('Generated');

            const waitTime = randomDelay();
            console.log('Waiting ' + (waitTime/1000).toFixed(0) + 's...');
            await sleep(waitTime);

            currentIndex++;
            updateProgress();
            processQueue();

        } catch (error) {
            console.error('Error:', error.message);
            currentIndex++;
            updateProgress();
            processQueue();
        }
    }

    setTimeout(createUI, 2000);
})();
        `;
    }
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
        const ipAddress = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || 'unknown';
        const userAgent = req.headers['user-agent'] || 'unknown';

        // Validate input
        if (!licenseKey || !deviceFingerprint) {
            return res.status(400).json({ valid: false, error: 'Missing license key or device fingerprint' });
        }

        // Check service status
        const { data: serviceSettings } = await supabase.from('service_settings').select('*').single();

        if (serviceSettings && !serviceSettings.enabled) {
            return res.status(503).json({ valid: false, error: 'Service is currently disabled' });
        }

        if (serviceSettings && serviceSettings.maintenance_mode) {
            return res.status(503).json({ valid: false, error: serviceSettings.maintenance_message || 'Service under maintenance' });
        }

        // Get license from database
        const { data: license, error: licenseError } = await supabase
            .from('licenses')
            .select('*')
            .eq('license_key', licenseKey)
            .single();
        
        const deviceHash = hashDeviceFingerprint(deviceFingerprint);

        if (licenseError || !license) {
            await supabase.from('validation_logs').insert({
                license_key: licenseKey,
                device_fingerprint_hash: deviceHash,
                status: 'invalid_key',
                ip_address: ipAddress,
                user_agent: userAgent
            });
            return res.status(401).json({ valid: false, error: 'Invalid license key' });
        }

        // Check license status
        if (license.status === 'suspended') {
            await supabase.from('validation_logs').insert({
                license_id: license.id,
                license_key: licenseKey,
                device_fingerprint_hash: deviceHash,
                status: 'suspended',
                ip_address: ipAddress,
                user_agent: userAgent
            });
            return res.status(403).json({ valid: false, error: 'License has been suspended' });
        }

        if (license.status === 'revoked') {
            return res.status(403).json({ valid: false, error: 'License has been revoked' });
        }

        // Check expiration
        const now = new Date();
        const expiryDate = new Date(license.expires_at);
        
        if (now > expiryDate) {
            await supabase.from('validation_logs').insert({
                license_id: license.id,
                license_key: licenseKey,
                device_fingerprint_hash: deviceHash,
                status: 'expired',
                ip_address: ipAddress,
                user_agent: userAgent
            });
            return res.status(401).json({ valid: false, error: 'License expired' });
        }

        // Get current activations
        const { data: activations } = await supabase
            .from('activations')
            .select('*')
            .eq('license_id', license.id)
            .eq('is_active', true);

        const currentActivations = activations || [];
        const existingActivation = currentActivations.find(a => a.device_fingerprint_hash === deviceHash);

        // Check activation limit
        if (!existingActivation && currentActivations.length >= license.max_activations) {
            await supabase.from('validation_logs').insert({
                license_id: license.id,
                license_key: licenseKey,
                device_fingerprint_hash: deviceHash,
                status: 'max_activations',
                ip_address: ipAddress,
                user_agent: userAgent
            });
            return res.status(403).json({ 
                valid: false, 
                error: 'Maximum activation limit reached',
                activationsUsed: currentActivations.length,
                maxActivations: license.max_activations
            });
        }

        // Add or update activation
        await supabase.from('activations').upsert({
            license_id: license.id,
            device_fingerprint_hash: deviceHash,
            device_info: { ip: ipAddress, userAgent: userAgent },
            last_validated_at: new Date().toISOString(),
            is_active: true
        }, { onConflict: 'license_id,device_fingerprint_hash' });

        // Log successful validation
        await supabase.from('validation_logs').insert({
            license_id: license.id,
            license_key: licenseKey,
            device_fingerprint_hash: deviceHash,
            status: 'success',
            ip_address: ipAddress,
            user_agent: userAgent
        });

        // Generate response payload
        const payload = {
            tier: license.tier,
            features: license.tier === 'pro' 
                ? ['csv_import', 'bulk_process', 'auto_download', 'priority_support', 'export_results']
                : ['bulk_process'],
            expiresAt: license.expires_at,
            maxPrompts: license.tier === 'pro' ? 1000 : 10
        };

        // Encrypt the script code
        const encryptedCode = encryptScript(getScriptCode(license.tier));

        return res.status(200).json({
            valid: true,
            payload: payload,
            encryptedCode: encryptedCode,
            message: 'License validated successfully'
        });

    } catch (error) {
        console.error('Validation error:', error);
        return res.status(500).json({ valid: false, error: 'Server error' });
    }
}
