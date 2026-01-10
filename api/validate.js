// api/validate.js
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

// Supabase client
const supabaseUrl = process.env.SUPABASE_URL || 'https://xynqpjlwrzwijmesywjp.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
});

// Simple in-memory rate limiting (resets on cold starts, but good enough for Vercel free tier)
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW = 60000; // 1 minute
const RATE_LIMIT_MAX = 10; // Max 10 requests per minute per IP

function checkRateLimit(ip) {
    const now = Date.now();
    const record = rateLimitMap.get(ip);
    
    if (!record || now - record.timestamp > RATE_LIMIT_WINDOW) {
        rateLimitMap.set(ip, { count: 1, timestamp: now });
        return true;
    }
    
    if (record.count >= RATE_LIMIT_MAX) {
        return false;
    }
    
    record.count++;
    return true;
}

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
    let generatedImages = []; // Track all generated images for download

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
                <div style="background:#16213e;padding:8px 12px;border-radius:8px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;">
                    <span style="color:#888;font-size:12px;">Monthly Limit:</span>
                    <span style="color:#00ff88;font-weight:bold;font-size:14px;">♾️ UNLIMITED</span>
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
                <button id="whisk-download-all" style="width:100%;margin-top:10px;padding:12px;background:linear-gradient(135deg,#667eea,#764ba2);border:none;border-radius:8px;color:#fff;font-weight:bold;cursor:pointer;">⬇️ Download All Created (<span id="whisk-img-count">0</span>)</button>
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
            generatedImages = [];
            updateProgress();
            updateImageCount();
            log('Cleared', 'info');
        });
        document.getElementById('whisk-export').addEventListener('click', exportResults);
        document.getElementById('whisk-download-all').addEventListener('click', downloadAllImages);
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

                // Wait for image to generate and capture it
                const waitTime = randomDelay();
                log('⏳ Waiting ' + (waitTime/1000).toFixed(0) + 's...', 'info');
                await sleep(waitTime);
                
                // Capture any new images after generation
                await captureNewImages();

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

    function updateImageCount() {
        const countEl = document.getElementById('whisk-img-count');
        if (countEl) countEl.textContent = generatedImages.length;
    }

    // Capture newly generated images after each prompt
    async function captureNewImages() {
        const imageSelectors = [
            'img[src*="blob:"]',
            'img[src*="generated"]',
            'img[src*="lh3.googleusercontent"]',
            'img[src*="data:image"]',
            '.generated-image img',
            '[class*="result"] img',
            '[class*="output"] img'
        ];
        
        for (const selector of imageSelectors) {
            const images = document.querySelectorAll(selector);
            images.forEach(img => {
                if (img.src && !generatedImages.includes(img.src) && img.naturalWidth > 100) {
                    generatedImages.push(img.src);
                    log('📸 Captured image #' + generatedImages.length, 'success');
                }
            });
        }
        updateImageCount();
    }

    async function downloadAllImages() {
        if (generatedImages.length === 0) {
            // Try to find images on page now
            await captureNewImages();
            if (generatedImages.length === 0) {
                alert('No images to download. Generate some images first!');
                return;
            }
        }
        
        log('⬇️ Downloading ' + generatedImages.length + ' images...', 'info');
        
        for (let i = 0; i < generatedImages.length; i++) {
            try {
                const imgSrc = generatedImages[i];
                const response = await fetch(imgSrc);
                const blob = await response.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'whisk-image-' + (i + 1) + '-' + Date.now() + '.png';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                
                log('Downloaded image ' + (i + 1) + '/' + generatedImages.length, 'success');
                await sleep(500); // Small delay between downloads
            } catch (err) {
                log('Failed to download image ' + (i + 1) + ': ' + err.message, 'error');
            }
        }
        
        log('✅ Download complete!', 'success');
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
        monthlyLimit: 10,
        minDelay: 30000,
        maxDelay: 40000,
        retryAttempts: 3,
        apiUrl: 'https://whisk-license-server-v458.vercel.app/api/usage',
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
    let remainingCount = CONFIG.monthlyLimit;
    let deviceFingerprint = '';

    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const randomDelay = () => Math.floor(Math.random() * (CONFIG.maxDelay - CONFIG.minDelay + 1)) + CONFIG.minDelay;

    // Generate device fingerprint
    function generateFingerprint() {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        ctx.textBaseline = 'top';
        ctx.font = '14px Arial';
        ctx.fillText('fingerprint', 2, 2);
        const canvasData = canvas.toDataURL();
        const navigatorData = navigator.userAgent + navigator.language + screen.width + screen.height;
        let hash = 0;
        const str = canvasData + navigatorData;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return 'FREE_' + Math.abs(hash).toString(16);
    }

    // Server-side usage tracking
    async function getUsageFromServer() {
        try {
            const response = await fetch(CONFIG.apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'get', deviceFingerprint, tier: 'free' })
            });
            const data = await response.json();
            if (data.success) {
                remainingCount = data.remaining;
                return data;
            }
        } catch (e) {
            console.error('Failed to get usage:', e);
        }
        return { remaining: remainingCount, used: 0, limit: CONFIG.monthlyLimit };
    }

    async function incrementUsageOnServer() {
        try {
            const response = await fetch(CONFIG.apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'increment', deviceFingerprint, tier: 'free' })
            });
            const data = await response.json();
            if (data.success) {
                remainingCount = data.remaining;
                updateRemainingDisplay();
            }
            return data;
        } catch (e) {
            console.error('Failed to increment usage:', e);
            return { success: false };
        }
    }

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

    async function createUI() {
        // Generate fingerprint first
        deviceFingerprint = generateFingerprint();
        
        // Get usage from server
        const usage = await getUsageFromServer();
        remainingCount = usage.remaining;

        const existing = document.getElementById('whisk-bulk-panel');
        if (existing) existing.remove();

        const panel = document.createElement('div');
        panel.id = 'whisk-bulk-panel';
        panel.innerHTML = \`
            <div style="position:fixed;top:10px;right:10px;width:380px;background:#1a1a2e;border-radius:12px;padding:20px;box-shadow:0 8px 32px rgba(0,0,0,0.3);z-index:10000;font-family:Arial,sans-serif;color:#fff;max-height:90vh;overflow-y:auto;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:15px;">
                    <div style="display:flex;align-items:center;gap:10px;">
                        <h3 style="margin:0;color:#888;">⚡ Whisk Bulk Prompter</h3>
                        <span style="background:#444;color:#fff;padding:2px 8px;border-radius:4px;font-size:12px;">FREE</span>
                    </div>
                    <button id="whisk-close" style="background:none;border:none;color:#888;font-size:20px;cursor:pointer;">✕</button>
                </div>
                <div style="background:#16213e;padding:10px;border-radius:8px;margin-bottom:10px;text-align:center;">
                    <span style="color:#888;font-size:12px;">Weekly Limit: </span>
                    <span id="whisk-remaining" style="color:#00d9ff;font-weight:bold;font-size:14px;">\${remainingCount}</span>
                    <span style="color:#888;font-size:12px;"> / 5 prompts remaining</span>
                </div>
                <textarea id="whisk-prompts" placeholder="Enter prompts..." style="width:100%;height:100px;background:#16213e;border:1px solid #0f3460;border-radius:8px;padding:10px;color:#fff;resize:none;box-sizing:border-box;"></textarea>
                <div id="whisk-progress" style="margin:10px 0;">
                    <div style="background:#16213e;border-radius:8px;overflow:hidden;height:16px;"><div id="whisk-progress-bar" style="height:100%;background:#666;width:0%;transition:width 0.3s;"></div></div>
                    <div id="whisk-status" style="text-align:center;margin-top:5px;color:#888;font-size:11px;">0/0</div>
                </div>
                <div style="display:flex;gap:10px;margin-bottom:15px;">
                    <button id="whisk-start" style="flex:1;padding:12px;background:#444;border:none;border-radius:8px;color:#fff;font-weight:bold;cursor:pointer;">▶ Start</button>
                    <button id="whisk-stop" style="flex:1;padding:12px;background:#e94560;border:none;border-radius:8px;color:#fff;font-weight:bold;cursor:pointer;display:none;">⏹ Stop</button>
                    <button id="whisk-clear" style="padding:12px;background:#e94560;border:none;border-radius:8px;color:#fff;cursor:pointer;">🗑</button>
                </div>
                
                <!-- PRO Upgrade Section -->
                <div style="background:linear-gradient(135deg,#0f3460,#16213e);border:1px solid #e94560;border-radius:10px;padding:15px;margin-top:10px;">
                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">
                        <span style="font-size:20px;">🚀</span>
                        <h4 style="margin:0;color:#e94560;font-size:14px;">Upgrade to PRO</h4>
                    </div>
                    <div style="font-size:12px;color:#aaa;margin-bottom:12px;">
                        <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
                            <span style="color:#4ade80;">✓</span> <span>Unlimited Image Generation</span>
                        </div>
                        <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
                            <span style="color:#4ade80;">✓</span> <span>Download All Images (Bulk)</span>
                        </div>
                        <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
                            <span style="color:#4ade80;">✓</span> <span>CSV Import Support</span>
                        </div>
                        <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
                            <span style="color:#4ade80;">✓</span> <span>Activity Log Panel</span>
                        </div>
                        <div style="display:flex;align-items:center;gap:6px;">
                            <span style="color:#4ade80;">✓</span> <span>Priority Support</span>
                        </div>
                    </div>
                    <div style="display:flex;gap:8px;">
                        <div style="flex:1;background:#1a1a2e;border-radius:8px;padding:10px;text-align:center;border:1px solid #333;">
                            <div style="color:#888;font-size:10px;margin-bottom:4px;">MONTHLY</div>
                            <div style="color:#00d9ff;font-weight:bold;font-size:16px;">Rs. 500</div>
                            <div style="color:#666;font-size:9px;">/month</div>
                        </div>
                        <div style="flex:1;background:#1a1a2e;border-radius:8px;padding:10px;text-align:center;border:1px solid #e94560;position:relative;">
                            <div style="position:absolute;top:-8px;left:50%;transform:translateX(-50%);background:#e94560;color:#fff;font-size:8px;padding:2px 6px;border-radius:4px;">BEST VALUE</div>
                            <div style="color:#888;font-size:10px;margin-bottom:4px;">YEARLY</div>
                            <div style="color:#00d9ff;font-weight:bold;font-size:16px;">Rs. 2,500</div>
                            <div style="color:#4ade80;font-size:9px;">Save Rs. 3,500!</div>
                        </div>
                    </div>
                    <a href="mailto:tharu20060116@gmail.com?subject=Whisk%20PRO%20Upgrade&body=Hi!%20I%20want%20to%20upgrade%20to%20Whisk%20Bulk%20Prompter%20PRO.%0A%0AMy%20preferred%20plan:%20[Monthly/Yearly]" target="_blank" style="display:block;background:linear-gradient(135deg,#e94560,#ff6b6b);color:#fff;text-align:center;padding:12px;border-radius:8px;margin-top:12px;text-decoration:none;font-weight:bold;font-size:13px;">
                        ✉️ Email to Upgrade
                    </a>
                    <div style="text-align:center;margin-top:8px;color:#666;font-size:10px;">tharu20060116@gmail.com</div>
                </div>
            </div>
        \`;
        document.body.appendChild(panel);
        
        updateRemainingDisplay();
        
        document.getElementById('whisk-start').addEventListener('click', startProcess);
        document.getElementById('whisk-stop').addEventListener('click', stopProcess);
        document.getElementById('whisk-clear').addEventListener('click', () => {
            document.getElementById('whisk-prompts').value = '';
            currentIndex = 0;
            updateProgress();
        });
        document.getElementById('whisk-close').addEventListener('click', () => panel.remove());
        
        console.log('Whisk FREE Ready - ' + remainingCount + ' prompts remaining this week');
    }

    function updateRemainingDisplay() {
        const el = document.getElementById('whisk-remaining');
        if (el) {
            el.textContent = remainingCount;
            el.style.color = remainingCount > 3 ? '#00d9ff' : (remainingCount > 0 ? '#FF9800' : '#F44336');
        }
    }

    function updateProgress() {
        const pct = prompts.length > 0 ? ((currentIndex / prompts.length) * 100).toFixed(0) : 0;
        document.getElementById('whisk-progress-bar').style.width = pct + '%';
        document.getElementById('whisk-status').textContent = currentIndex + '/' + prompts.length;
    }

    async function startProcess() {
        // Re-check from server before starting
        const usage = await getUsageFromServer();
        remainingCount = usage.remaining;
        updateRemainingDisplay();
        
        if (remainingCount <= 0) {
            alert('Weekly limit reached! You have used all 5 free prompts this week.\\n\\nUpgrade to PRO for unlimited bulk generation!');
            return;
        }
        
        prompts = document.getElementById('whisk-prompts').value.split('\\n').filter(p => p.trim());
        if (prompts.length === 0) { alert('Enter at least one prompt'); return; }
        
        // Limit prompts to remaining quota
        if (prompts.length > remainingCount) {
            prompts = prompts.slice(0, remainingCount);
            alert('You can only run ' + remainingCount + ' more prompts this week. Processing ' + remainingCount + ' prompts.');
        }
        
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

        // Check remaining before each generation
        if (remainingCount <= 0) {
            alert('Weekly limit reached!');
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
            
            // Increment usage on server
            await incrementUsageOnServer();

            const waitTime = randomDelay();
            console.log('Waiting ' + (waitTime/1000).toFixed(0) + 's... (' + remainingCount + ' remaining this month)');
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

    // Rate limiting check
    const clientIp = req.headers['x-forwarded-for']?.split(',')[0] || req.headers['x-real-ip'] || 'unknown';
    if (!checkRateLimit(clientIp)) {
        return res.status(429).json({ 
            valid: false, 
            error: 'Too many requests. Please wait a moment and try again.' 
        });
    }

    try {
        const { licenseKey, deviceFingerprint } = req.body;
        const ipAddress = clientIp;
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
