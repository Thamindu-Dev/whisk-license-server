// api/validate.js
import crypto from 'crypto';

// Simple in-memory database (Use MongoDB/PostgreSQL in production)
const LICENSE_DATABASE = {
    'WHISK-PRO-2024-ABCD1234': {
        email: 'user@example.com',
        tier: 'pro',
        expiresAt: '2027-12-31',
        maxActivations: 3,
        activations: []
    },
    'WHISK-FREE-2024-WXYZ5678': {
        email: 'free@example.com',
        tier: 'free',
        expiresAt: '2026-12-31',
        maxActivations: 1,
        activations: []
    }
};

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
// ==========================================
// WHISK BULK PROMPTER PRO - FULL VERSION
// ==========================================
(function() {
    'use strict';
    
    const CONFIG = {
        tier: 'pro',
        maxPrompts: 1000,
        autoDownload: true,
        batchSize: 50,
        delayBetweenPrompts: 2000
    };

    // State management
    let prompts = [];
    let currentIndex = 0;
    let isRunning = false;
    let results = [];

    // Create UI
    function createUI() {
        const panel = document.createElement('div');
        panel.id = 'whisk-bulk-panel';
        panel.innerHTML = \`
            <div style="position:fixed;top:10px;right:10px;width:400px;background:#1a1a2e;border-radius:12px;padding:20px;box-shadow:0 8px 32px rgba(0,0,0,0.3);z-index:10000;font-family:Arial,sans-serif;color:#fff;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:15px;">
                    <h3 style="margin:0;color:#00d9ff;">⚡ Whisk Bulk Prompter Pro</h3>
                    <span style="background:#00d9ff;color:#000;padding:2px 8px;border-radius:4px;font-size:12px;">PRO</span>
                </div>
                
                <textarea id="whisk-prompts" placeholder="Enter prompts (one per line)..." style="width:100%;height:150px;background:#16213e;border:1px solid #0f3460;border-radius:8px;padding:10px;color:#fff;resize:vertical;box-sizing:border-box;"></textarea>
                
                <div style="margin:15px 0;">
                    <label style="display:block;margin-bottom:5px;color:#888;">Or import CSV:</label>
                    <input type="file" id="whisk-csv" accept=".csv,.txt" style="width:100%;padding:8px;background:#16213e;border:1px solid #0f3460;border-radius:8px;color:#fff;box-sizing:border-box;">
                </div>
                
                <div style="display:flex;gap:10px;margin-bottom:15px;">
                    <div style="flex:1;">
                        <label style="display:block;margin-bottom:5px;color:#888;font-size:12px;">Delay (ms):</label>
                        <input type="number" id="whisk-delay" value="2000" min="1000" style="width:100%;padding:8px;background:#16213e;border:1px solid #0f3460;border-radius:8px;color:#fff;box-sizing:border-box;">
                    </div>
                    <div style="flex:1;">
                        <label style="display:block;margin-bottom:5px;color:#888;font-size:12px;">Batch Size:</label>
                        <input type="number" id="whisk-batch" value="50" min="1" max="100" style="width:100%;padding:8px;background:#16213e;border:1px solid #0f3460;border-radius:8px;color:#fff;box-sizing:border-box;">
                    </div>
                </div>
                
                <div style="display:flex;align-items:center;gap:10px;margin-bottom:15px;">
                    <input type="checkbox" id="whisk-autodownload" checked>
                    <label for="whisk-autodownload" style="color:#888;font-size:14px;">Auto-download images</label>
                </div>
                
                <div id="whisk-progress" style="display:none;margin-bottom:15px;">
                    <div style="background:#16213e;border-radius:8px;overflow:hidden;height:20px;">
                        <div id="whisk-progress-bar" style="height:100%;background:linear-gradient(90deg,#00d9ff,#00ff88);width:0%;transition:width 0.3s;"></div>
                    </div>
                    <div id="whisk-status" style="text-align:center;margin-top:5px;color:#888;font-size:12px;">0 / 0</div>
                </div>
                
                <div style="display:flex;gap:10px;">
                    <button id="whisk-start" style="flex:1;padding:12px;background:linear-gradient(135deg,#00d9ff,#00ff88);border:none;border-radius:8px;color:#000;font-weight:bold;cursor:pointer;">▶ Start</button>
                    <button id="whisk-stop" style="flex:1;padding:12px;background:#e94560;border:none;border-radius:8px;color:#fff;font-weight:bold;cursor:pointer;display:none;">⏹ Stop</button>
                    <button id="whisk-export" style="padding:12px;background:#0f3460;border:none;border-radius:8px;color:#fff;cursor:pointer;">📥</button>
                </div>
                
                <div id="whisk-log" style="margin-top:15px;max-height:100px;overflow-y:auto;font-size:11px;color:#666;"></div>
            </div>
        \`;
        document.body.appendChild(panel);
        
        // Event listeners
        document.getElementById('whisk-start').addEventListener('click', startBulkProcess);
        document.getElementById('whisk-stop').addEventListener('click', stopBulkProcess);
        document.getElementById('whisk-export').addEventListener('click', exportResults);
        document.getElementById('whisk-csv').addEventListener('change', handleCSVImport);
    }

    // CSV Import
    function handleCSVImport(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = function(event) {
            const content = event.target.result;
            const lines = content.split(/\\r?\\n/).filter(line => line.trim());
            document.getElementById('whisk-prompts').value = lines.join('\\n');
            log('Imported ' + lines.length + ' prompts from file');
        };
        reader.readAsText(file);
    }

    // Start bulk processing
    async function startBulkProcess() {
        const textarea = document.getElementById('whisk-prompts');
        prompts = textarea.value.split('\\n').filter(p => p.trim());
        
        if (prompts.length === 0) {
            alert('Please enter at least one prompt');
            return;
        }
        
        if (prompts.length > CONFIG.maxPrompts) {
            alert('Maximum ' + CONFIG.maxPrompts + ' prompts allowed');
            return;
        }
        
        currentIndex = 0;
        isRunning = true;
        results = [];
        
        document.getElementById('whisk-start').style.display = 'none';
        document.getElementById('whisk-stop').style.display = 'block';
        document.getElementById('whisk-progress').style.display = 'block';
        
        log('Starting bulk process with ' + prompts.length + ' prompts');
        
        await processNextPrompt();
    }

    // Stop bulk processing
    function stopBulkProcess() {
        isRunning = false;
        document.getElementById('whisk-start').style.display = 'block';
        document.getElementById('whisk-stop').style.display = 'none';
        log('Process stopped by user');
    }

    // Process next prompt
    async function processNextPrompt() {
        if (!isRunning || currentIndex >= prompts.length) {
            if (currentIndex >= prompts.length) {
                log('✅ All prompts completed!');
                if (document.getElementById('whisk-autodownload').checked) {
                    downloadAllImages();
                }
            }
            stopBulkProcess();
            return;
        }
        
        const prompt = prompts[currentIndex];
        updateProgress();
        log('Processing: ' + prompt.substring(0, 50) + '...');
        
        try {
            await enterPrompt(prompt);
            await clickGenerate();
            await waitForResult();
            
            const imageUrl = await captureResult();
            results.push({ prompt, imageUrl, status: 'success' });
            
        } catch (error) {
            log('Error: ' + error.message);
            results.push({ prompt, error: error.message, status: 'failed' });
        }
        
        currentIndex++;
        const delay = parseInt(document.getElementById('whisk-delay').value) || 2000;
        setTimeout(processNextPrompt, delay);
    }

    // Enter prompt into Whisk
    async function enterPrompt(prompt) {
        const textarea = document.querySelector('textarea[placeholder*="prompt"], textarea[aria-label*="prompt"], .prompt-input textarea');
        if (!textarea) throw new Error('Prompt input not found');
        
        textarea.value = prompt;
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(500);
    }

    // Click generate button
    async function clickGenerate() {
        const button = document.querySelector('button[aria-label*="Generate"], button:contains("Generate"), .generate-button');
        if (!button) throw new Error('Generate button not found');
        
        button.click();
        await sleep(1000);
    }

    // Wait for result
    async function waitForResult() {
        const maxWait = 60000; // 60 seconds
        const startTime = Date.now();
        
        while (Date.now() - startTime < maxWait) {
            const resultImage = document.querySelector('.result-image img, .output-image img, [data-testid="result-image"]');
            if (resultImage && resultImage.src) {
                return;
            }
            await sleep(1000);
        }
        
        throw new Error('Timeout waiting for result');
    }

    // Capture result image
    async function captureResult() {
        const resultImage = document.querySelector('.result-image img, .output-image img, [data-testid="result-image"]');
        return resultImage ? resultImage.src : null;
    }

    // Update progress bar
    function updateProgress() {
        const progressBar = document.getElementById('whisk-progress-bar');
        const status = document.getElementById('whisk-status');
        const percent = ((currentIndex + 1) / prompts.length) * 100;
        
        progressBar.style.width = percent + '%';
        status.textContent = (currentIndex + 1) + ' / ' + prompts.length;
    }

    // Download all images
    async function downloadAllImages() {
        log('Downloading ' + results.filter(r => r.imageUrl).length + ' images...');
        
        for (let i = 0; i < results.length; i++) {
            if (results[i].imageUrl) {
                try {
                    const response = await fetch(results[i].imageUrl);
                    const blob = await response.blob();
                    const url = URL.createObjectURL(blob);
                    
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'whisk_' + (i + 1) + '_' + Date.now() + '.png';
                    a.click();
                    
                    URL.revokeObjectURL(url);
                    await sleep(500);
                } catch (e) {
                    log('Failed to download image ' + (i + 1));
                }
            }
        }
        
        log('✅ Download complete!');
    }

    // Export results
    function exportResults() {
        const csv = 'Prompt,Status,ImageURL\\n' + results.map(r => 
            '"' + r.prompt.replace(/"/g, '""') + '",' + r.status + ',' + (r.imageUrl || r.error || '')
        ).join('\\n');
        
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = 'whisk_results_' + Date.now() + '.csv';
        a.click();
        
        URL.revokeObjectURL(url);
        log('Results exported to CSV');
    }

    // Logging
    function log(message) {
        const logDiv = document.getElementById('whisk-log');
        const time = new Date().toLocaleTimeString();
        logDiv.innerHTML = '[' + time + '] ' + message + '<br>' + logDiv.innerHTML;
    }

    // Sleep helper
    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Initialize
    createUI();
    console.log('Whisk Bulk Prompter Pro loaded!');
})();
        `;
    } else {
        return `
// ==========================================
// WHISK BULK PROMPTER - FREE VERSION
// ==========================================
(function() {
    'use strict';
    
    const CONFIG = {
        tier: 'free',
        maxPrompts: 10,
        autoDownload: false,
        batchSize: 5,
        delayBetweenPrompts: 3000
    };

    // State management
    let prompts = [];
    let currentIndex = 0;
    let isRunning = false;
    let results = [];

    // Create UI
    function createUI() {
        const panel = document.createElement('div');
        panel.id = 'whisk-bulk-panel';
        panel.innerHTML = \`
            <div style="position:fixed;top:10px;right:10px;width:350px;background:#2d2d2d;border-radius:12px;padding:20px;box-shadow:0 8px 32px rgba(0,0,0,0.3);z-index:10000;font-family:Arial,sans-serif;color:#fff;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:15px;">
                    <h3 style="margin:0;color:#888;">⚡ Whisk Bulk Prompter</h3>
                    <span style="background:#666;color:#fff;padding:2px 8px;border-radius:4px;font-size:12px;">FREE</span>
                </div>
                
                <textarea id="whisk-prompts" placeholder="Enter prompts (one per line, max 10)..." style="width:100%;height:120px;background:#3d3d3d;border:1px solid #555;border-radius:8px;padding:10px;color:#fff;resize:vertical;box-sizing:border-box;"></textarea>
                
                <div style="margin:10px 0;padding:10px;background:#444;border-radius:8px;font-size:12px;color:#aaa;">
                    ⚠️ Free version limited to 10 prompts. <a href="#" style="color:#00d9ff;">Upgrade to Pro</a>
                </div>
                
                <div id="whisk-progress" style="display:none;margin-bottom:15px;">
                    <div style="background:#3d3d3d;border-radius:8px;overflow:hidden;height:20px;">
                        <div id="whisk-progress-bar" style="height:100%;background:#888;width:0%;transition:width 0.3s;"></div>
                    </div>
                    <div id="whisk-status" style="text-align:center;margin-top:5px;color:#888;font-size:12px;">0 / 0</div>
                </div>
                
                <div style="display:flex;gap:10px;">
                    <button id="whisk-start" style="flex:1;padding:12px;background:#666;border:none;border-radius:8px;color:#fff;font-weight:bold;cursor:pointer;">▶ Start</button>
                    <button id="whisk-stop" style="flex:1;padding:12px;background:#e94560;border:none;border-radius:8px;color:#fff;font-weight:bold;cursor:pointer;display:none;">⏹ Stop</button>
                </div>
                
                <div id="whisk-log" style="margin-top:15px;max-height:80px;overflow-y:auto;font-size:11px;color:#666;"></div>
            </div>
        \`;
        document.body.appendChild(panel);
        
        // Event listeners
        document.getElementById('whisk-start').addEventListener('click', startBulkProcess);
        document.getElementById('whisk-stop').addEventListener('click', stopBulkProcess);
    }

    // Start bulk processing
    async function startBulkProcess() {
        const textarea = document.getElementById('whisk-prompts');
        prompts = textarea.value.split('\\n').filter(p => p.trim()).slice(0, CONFIG.maxPrompts);
        
        if (prompts.length === 0) {
            alert('Please enter at least one prompt');
            return;
        }
        
        currentIndex = 0;
        isRunning = true;
        results = [];
        
        document.getElementById('whisk-start').style.display = 'none';
        document.getElementById('whisk-stop').style.display = 'block';
        document.getElementById('whisk-progress').style.display = 'block';
        
        log('Starting bulk process with ' + prompts.length + ' prompts');
        
        await processNextPrompt();
    }

    // Stop bulk processing
    function stopBulkProcess() {
        isRunning = false;
        document.getElementById('whisk-start').style.display = 'block';
        document.getElementById('whisk-stop').style.display = 'none';
        log('Process stopped');
    }

    // Process next prompt
    async function processNextPrompt() {
        if (!isRunning || currentIndex >= prompts.length) {
            if (currentIndex >= prompts.length) {
                log('✅ All prompts completed!');
            }
            stopBulkProcess();
            return;
        }
        
        const prompt = prompts[currentIndex];
        updateProgress();
        log('Processing: ' + prompt.substring(0, 30) + '...');
        
        try {
            await enterPrompt(prompt);
            await clickGenerate();
            await waitForResult();
            results.push({ prompt, status: 'success' });
        } catch (error) {
            log('Error: ' + error.message);
            results.push({ prompt, error: error.message, status: 'failed' });
        }
        
        currentIndex++;
        setTimeout(processNextPrompt, CONFIG.delayBetweenPrompts);
    }

    // Enter prompt into Whisk
    async function enterPrompt(prompt) {
        const textarea = document.querySelector('textarea[placeholder*="prompt"], textarea[aria-label*="prompt"], .prompt-input textarea');
        if (!textarea) throw new Error('Prompt input not found');
        
        textarea.value = prompt;
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(500);
    }

    // Click generate button
    async function clickGenerate() {
        const button = document.querySelector('button[aria-label*="Generate"], button:contains("Generate"), .generate-button');
        if (!button) throw new Error('Generate button not found');
        
        button.click();
        await sleep(1000);
    }

    // Wait for result
    async function waitForResult() {
        const maxWait = 60000;
        const startTime = Date.now();
        
        while (Date.now() - startTime < maxWait) {
            const resultImage = document.querySelector('.result-image img, .output-image img, [data-testid="result-image"]');
            if (resultImage && resultImage.src) {
                return;
            }
            await sleep(1000);
        }
        
        throw new Error('Timeout waiting for result');
    }

    // Update progress bar
    function updateProgress() {
        const progressBar = document.getElementById('whisk-progress-bar');
        const status = document.getElementById('whisk-status');
        const percent = ((currentIndex + 1) / prompts.length) * 100;
        
        progressBar.style.width = percent + '%';
        status.textContent = (currentIndex + 1) + ' / ' + prompts.length;
    }

    // Logging
    function log(message) {
        const logDiv = document.getElementById('whisk-log');
        const time = new Date().toLocaleTimeString();
        logDiv.innerHTML = '[' + time + '] ' + message + '<br>' + logDiv.innerHTML;
    }

    // Sleep helper
    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Initialize
    createUI();
    console.log('Whisk Bulk Prompter Free loaded!');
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
                ? ['csv_import', 'bulk_process', 'auto_download', 'priority_support', 'export_results']
                : ['bulk_process'],
            expiresAt: license.expiresAt,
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
        return res.status(500).json({ 
            valid: false, 
            error: 'Server error' 
        });
    }
}
