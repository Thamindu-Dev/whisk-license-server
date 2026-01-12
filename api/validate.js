// api/validate.js - Open Source Version
// No license validation required - serves the script directly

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

// Return the open source script code - no tiers, no restrictions
function getScriptCode() {
    return `
// WHISK BULK PROMPTER - Open Source Version
// No license required, no limitations
(function() {
    'use strict';

    // Default configuration - can be overridden by user
    const DEFAULTS = {
        minDelay: 25000,
        maxDelay: 35000,
        retryAttempts: 3,
        autoScroll: false,
        autoStart: false,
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

    // Presets for different use cases
    const PRESETS = {
        conservative: {
            name: 'Conservative',
            description: 'Slower but safer (40-60s delay)',
            minDelay: 40000,
            maxDelay: 60000,
            retryAttempts: 5
        },
        balanced: {
            name: 'Balanced',
            description: 'Default settings (25-35s delay)',
            minDelay: 25000,
            maxDelay: 35000,
            retryAttempts: 3
        },
        aggressive: {
            name: 'Aggressive',
            description: 'Faster but may trigger limits (15-25s delay)',
            minDelay: 15000,
            maxDelay: 25000,
            retryAttempts: 2
        },
        testing: {
            name: 'Testing',
            description: 'For testing only (5-10s delay)',
            minDelay: 5000,
            maxDelay: 10000,
            retryAttempts: 1
        }
    };

    // Load user config from localStorage
    let config = { ...DEFAULTS };
    try {
        const saved = localStorage.getItem('whisk_config');
        if (saved) {
            config = { ...DEFAULTS, ...JSON.parse(saved) };
        }
    } catch (e) {
        console.warn('[Whisk] Failed to load config:', e);
    }

    // Runtime state
    let prompts = [], currentIndex = 0, isRunning = false, results = [];
    let logPanel, progressBar, configPanel;
    let generatedImages = [];
    let stats = {
        totalRun: 0,
        totalSuccess: 0,
        totalFailed: 0,
        totalImages: 0,
        sessionStart: Date.now()
    };

    // Load stats from localStorage
    try {
        const savedStats = localStorage.getItem('whisk_stats');
        if (savedStats) {
            stats = { ...stats, ...JSON.parse(savedStats) };
        }
    } catch (e) {}

    // Save stats
    function saveStats() {
        try {
            localStorage.setItem('whisk_stats', JSON.stringify(stats));
        } catch (e) {}
    }

    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const randomDelay = () => Math.floor(Math.random() * (config.maxDelay - config.minDelay + 1)) + config.minDelay;

    function log(msg, type = 'info') {
        const colors = { info: '#2196F3', success: '#4CAF50', error: '#F44336', warning: '#FF9800' };
        console.log('[Whisk] ' + msg);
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
            const statusEl = document.getElementById('whisk-status');
            if (statusEl) {
                statusEl.textContent = currentIndex + '/' + prompts.length + ' (' + percent + '%)';
            }
        }
        updateStats();
    }

    function updateStats() {
        const successCount = results.filter(r => r.status === 'success').length;
        const failCount = results.filter(r => r.status === 'error').length;
        const statsEl = document.getElementById('whisk-stats');
        if (statsEl) {
            statsEl.innerHTML = 'Session: ' + successCount + ' success, ' + failCount + ' failed | Total: ' + stats.totalSuccess + ' success, ' + stats.totalFailed + ' failed | Images: ' + generatedImages.length;
        }
    }

    function findElement(selectors, searchText = null) {
        for (let selector of selectors) {
            try {
                const elem = document.querySelector(selector);
                if (elem) {
                    log('Found element: ' + selector, 'success');
                    return elem;
                }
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

    function setReactValue(element, value) {
        if (!element) {
            throw new Error('Element is null or undefined');
        }
        let prototype = element.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        const nativeSetter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
        if (nativeSetter) nativeSetter.call(element, value);
        else element.value = value;
        ['input', 'change', 'keydown', 'keyup', 'blur'].forEach(evt => {
            element.dispatchEvent(new Event(evt, { bubbles: true }));
        });
    }

    function createConfigPanel() {
        const panel = document.createElement('div');
        panel.id = 'whisk-config-panel';
        panel.style.cssText = 'position:fixed;top:10px;left:10px;width:320px;background:#1a1a2e;border-radius:12px;padding:20px;box-shadow:0 8px 32px rgba(0,0,0,0.3);z-index:10000;font-family:Arial,sans-serif;color:#fff;display:none;';

        let presetOptions = Object.entries(PRESETS).map(([key, preset]) =>
            '<option value="' + key + '">' + preset.name + ' - ' + preset.description + '</option>'
        ).join('');

        panel.innerHTML = \`
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:15px;">
                <h3 style="margin:0;color:#00d9ff;">⚙️ Settings</h3>
                <button id="whisk-close-config" style="background:none;border:none;color:#00d9ff;font-size:20px;cursor:pointer;">✕</button>
            </div>
            <div style="margin-bottom:12px;">
                <label style="display:block;margin-bottom:5px;color:#888;font-size:12px;">Preset:</label>
                <select id="whisk-preset" style="width:100%;padding:8px;background:#16213e;border:1px solid #0f3460;border-radius:8px;color:#fff;">
                    \${presetOptions}
                </select>
            </div>
            <div style="margin-bottom:12px;">
                <label style="display:block;margin-bottom:5px;color:#888;font-size:12px;">Min Delay (ms):</label>
                <input type="number" id="whisk-min-delay" value="\${config.minDelay}" style="width:100%;padding:8px;background:#16213e;border:1px solid #0f3460;border-radius:8px;color:#fff;">
            </div>
            <div style="margin-bottom:12px;">
                <label style="display:block;margin-bottom:5px;color:#888;font-size:12px;">Max Delay (ms):</label>
                <input type="number" id="whisk-max-delay" value="\${config.maxDelay}" style="width:100%;padding:8px;background:#16213e;border:1px solid #0f3460;border-radius:8px;color:#fff;">
            </div>
            <div style="margin-bottom:12px;">
                <label style="display:block;margin-bottom:5px;color:#888;font-size:12px;">Retry Attempts:</label>
                <input type="number" id="whisk-retry" value="\${config.retryAttempts}" min="1" max="10" style="width:100%;padding:8px;background:#16213e;border:1px solid #0f3460;border-radius:8px;color:#fff;">
            </div>
            <div style="display:flex;gap:10px;">
                <button id="whisk-save-config" style="flex:1;padding:10px;background:linear-gradient(135deg,#00d9ff,#00ff88);border:none;border-radius:8px;color:#000;font-weight:bold;cursor:pointer;">Save</button>
                <button id="whisk-reset-stats" style="flex:1;padding:10px;background:#e94560;border:none;border-radius:8px;color:#fff;font-weight:bold;cursor:pointer;">Reset Stats</button>
            </div>
        \`;

        return panel;
    }

    function createUI() {
        const existing = document.getElementById('whisk-bulk-panel');
        if (existing) existing.remove();

        const panel = document.createElement('div');
        panel.id = 'whisk-bulk-panel';
        panel.innerHTML = \`
            <div style="position:fixed;top:10px;right:10px;width:420px;background:#1a1a2e;border-radius:12px;padding:20px;box-shadow:0 8px 32px rgba(0,0,0,0.3);z-index:10000;font-family:Arial,sans-serif;color:#fff;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:15px;">
                    <div style="display:flex;align-items:center;gap:10px;">
                        <h3 style="margin:0;color:#00d9ff;">⚡ Whisk Bulk Prompter</h3>
                        <span style="background:#00d9ff;color:#000;padding:2px 8px;border-radius:4px;font-size:12px;">Open Source</span>
                    </div>
                    <div style="display:flex;gap:5px;">
                        <button id="whisk-settings-btn" style="background:none;border:none;color:#00d9ff;font-size:18px;cursor:pointer;" title="Settings">⚙️</button>
                        <button id="whisk-close" style="background:none;border:none;color:#00d9ff;font-size:20px;cursor:pointer;">✕</button>
                    </div>
                </div>
                <div style="background:#16213e;padding:10px;border-radius:8px;margin-bottom:10px;font-size:12px;">
                    <div style="color:#888;margin-bottom:5px;">Current Config: <span style="color:#00d9ff;">\${config.minDelay/1000}s-\${config.maxDelay/1000}s delay, \${config.retryAttempts} retries</span></div>
                    <div id="whisk-stats" style="color:#888;">Session: 0 success, 0 failed | Total: \${stats.totalSuccess} success, \${stats.totalFailed} failed</div>
                </div>
                <textarea id="whisk-prompts" placeholder="Enter prompts (one per line)..." style="width:100%;height:120px;background:#16213e;border:1px solid #0f3460;border-radius:8px;padding:10px;color:#fff;resize:vertical;box-sizing:border-box;"></textarea>
                <div style="margin:10px 0;">
                    <label style="display:block;margin-bottom:5px;color:#888;font-size:12px;">Or import CSV:</label>
                    <input type="file" id="whisk-csv" accept=".csv,.txt" style="width:100%;padding:8px;background:#16213e;border:1px solid #0f3460;border-radius:8px;color:#fff;box-sizing:border-box;">
                </div>
                <div id="whisk-progress" style="margin:15px 0;">
                    <div style="background:#16213e;border-radius:8px;overflow:hidden;height:20px;">
                        <div id="whisk-progress-bar" style="height:100%;background:linear-gradient(90deg,#00d9ff,#00ff88);width:0%;transition:width 0.3s;"></div>
                    </div>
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

        // Config panel
        configPanel = createConfigPanel();

        document.body.appendChild(panel);
        document.body.appendChild(configPanel);

        logPanel = document.getElementById('whisk-log');
        progressBar = document.getElementById('whisk-progress-bar');

        // Event listeners
        document.getElementById('whisk-start').addEventListener('click', startProcess);
        document.getElementById('whisk-stop').addEventListener('click', stopProcess);
        document.getElementById('whisk-clear').addEventListener('click', clearAll);
        document.getElementById('whisk-export').addEventListener('click', exportResults);
        document.getElementById('whisk-download-all').addEventListener('click', downloadAllImages);
        document.getElementById('whisk-csv').addEventListener('change', handleCSV);
        document.getElementById('whisk-close').addEventListener('click', () => {
            panel.remove();
            configPanel.remove();
        });
        document.getElementById('whisk-settings-btn').addEventListener('click', () => {
            configPanel.style.display = configPanel.style.display === 'none' ? 'block' : 'none';
        });

        // Config panel listeners
        document.getElementById('whisk-close-config').addEventListener('click', () => {
            configPanel.style.display = 'none';
        });
        document.getElementById('whisk-preset').addEventListener('change', (e) => {
            const preset = PRESETS[e.target.value];
            if (preset) {
                document.getElementById('whisk-min-delay').value = preset.minDelay;
                document.getElementById('whisk-max-delay').value = preset.maxDelay;
                document.getElementById('whisk-retry').value = preset.retryAttempts;
            }
        });
        document.getElementById('whisk-save-config').addEventListener('click', () => {
            config.minDelay = parseInt(document.getElementById('whisk-min-delay').value) || DEFAULTS.minDelay;
            config.maxDelay = parseInt(document.getElementById('whisk-max-delay').value) || DEFAULTS.maxDelay;
            config.retryAttempts = parseInt(document.getElementById('whisk-retry').value) || DEFAULTS.retryAttempts;
            localStorage.setItem('whisk_config', JSON.stringify(config));
            log('Settings saved!', 'success');
            configPanel.style.display = 'none';
            // Update display
            const configDisplay = panel.querySelector('.background\\\\:#16213e .color\\\\:#888');
            if (configDisplay) {
                configDisplay.innerHTML = 'Current Config: <span style="color:#00d9ff;">' + (config.minDelay/1000) + 's-' + (config.maxDelay/1000) + 's delay, ' + config.retryAttempts + ' retries</span>';
            }
        });
        document.getElementById('whisk-reset-stats').addEventListener('click', () => {
            if (confirm('Reset all statistics?')) {
                stats = {
                    totalRun: 0,
                    totalSuccess: 0,
                    totalFailed: 0,
                    totalImages: 0,
                    sessionStart: Date.now()
                };
                saveStats();
                updateStats();
                log('Statistics reset!', 'success');
            }
        });

        updateStats();
        log('Whisk Bulk Prompter Ready - Open Source Version v6.0', 'success');
    }

    function clearAll() {
        document.getElementById('whisk-prompts').value = '';
        if (logPanel) logPanel.innerHTML = '';
        results = [];
        currentIndex = 0;
        generatedImages = [];
        updateProgress();
        updateImageCount();
        log('Cleared', 'info');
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
        if (prompts.length === 0) {
            alert('Please enter at least one prompt');
            return;
        }

        // Check if page is ready
        if (!document.querySelector('textarea') && !document.querySelector('input[type="text"]')) {
            alert('Could not find input fields. Make sure you are on the correct page (labs.google/fx/tools/whisk)');
            return;
        }

        isRunning = true;
        results = [];
        currentIndex = 0;

        const startBtn = document.getElementById('whisk-start');
        const stopBtn = document.getElementById('whisk-stop');
        if (startBtn) startBtn.style.display = 'none';
        if (stopBtn) stopBtn.style.display = 'block';

        stats.totalRun += prompts.length;
        saveStats();

        await processQueue();
    }

    function stopProcess() {
        isRunning = false;
        const startBtn = document.getElementById('whisk-start');
        const stopBtn = document.getElementById('whisk-stop');
        if (startBtn) startBtn.style.display = 'block';
        if (stopBtn) stopBtn.style.display = 'none';
        log('Stopped by user', 'warning');
    }

    async function processQueue() {
        if (!isRunning || currentIndex >= prompts.length) {
            if (currentIndex >= prompts.length) {
                const successCount = results.filter(r => r.status === 'success').length;
                const failCount = results.filter(r => r.status === 'error').length;

                stats.totalSuccess += successCount;
                stats.totalFailed += failCount;
                saveStats();

                log('✅ All done! ' + successCount + '/' + results.length + ' successful', 'success');
            }
            stopProcess();
            return;
        }

        const prompt = prompts[currentIndex];
        log('Processing [' + (currentIndex + 1) + '/' + prompts.length + ']: ' + prompt.substring(0, 40) + '...', 'info');
        updateProgress();

        let attempts = 0;
        while (attempts < config.retryAttempts) {
            try {
                // Find input field with better error handling
                const inputField = findElement(config.inputSelectors);
                if (!inputField) {
                    throw new Error('Input field not found - check if page is fully loaded');
                }

                // Find submit button
                const submitBtn = findElement(config.buttonSelectors, true);
                if (!submitBtn) {
                    throw new Error('Submit button not found - check if generation UI is visible');
                }

                // Set value with React compatibility
                setReactValue(inputField, '');
                await sleep(300);
                setReactValue(inputField, prompt);
                await sleep(1000);

                // Click submit
                submitBtn.click();
                log('✓ Generation started', 'success');
                results.push({ prompt, status: 'success' });

                // Wait for generation
                const waitTime = randomDelay();
                log('⏳ Waiting ' + (waitTime/1000).toFixed(0) + 's...', 'info');
                await sleep(waitTime);

                // Try to capture images
                await captureNewImages();

                currentIndex++;
                updateProgress();

                // Process next
                setTimeout(() => processQueue(), 100);
                return;

            } catch (error) {
                attempts++;
                const errorMsg = error.message || 'Unknown error';
                log('Attempt ' + attempts + ' failed: ' + errorMsg, 'error');

                if (attempts >= config.retryAttempts) {
                    log('⏭️ Skipping after ' + config.retryAttempts + ' attempts', 'warning');
                    results.push({ prompt, status: 'error', error: errorMsg });
                    currentIndex++;
                    updateProgress();

                    // Continue with next
                    setTimeout(() => processQueue(), 1000);
                    return;
                }

                // Wait before retry
                await sleep(3000);
            }
        }
    }

    function updateImageCount() {
        const countEl = document.getElementById('whisk-img-count');
        if (countEl) countEl.textContent = generatedImages.length;
    }

    async function captureNewImages() {
        const imageSelectors = [
            'img[src*="blob:"]',
            'img[src*="generated"]',
            'img[src*="lh3.googleusercontent"]',
            'img[src*="data:image"]',
            '.generated-image img',
            '[class*="result"] img',
            '[class*="output"] img',
            '[class*="image"] img'
        ];

        let newCount = 0;
        for (const selector of imageSelectors) {
            try {
                const images = document.querySelectorAll(selector);
                images.forEach(img => {
                    if (img.src && !generatedImages.includes(img.src) && img.naturalWidth > 100) {
                        generatedImages.push(img.src);
                        newCount++;
                    }
                });
            } catch (e) {
                // Selector might be invalid, skip it
            }
        }

        if (newCount > 0) {
            log('📸 Captured ' + newCount + ' new image(s)', 'success');
        }
        updateImageCount();
    }

    async function downloadAllImages() {
        // Try to capture any images we might have missed
        await captureNewImages();

        if (generatedImages.length === 0) {
            alert('No images to download. Generate some images first!');
            return;
        }

        log('⬇️ Downloading ' + generatedImages.length + ' images...', 'info');

        let downloaded = 0;
        let failed = 0;

        for (let i = 0; i < generatedImages.length; i++) {
            try {
                const imgSrc = generatedImages[i];

                // Try fetch first
                let blob;
                try {
                    const response = await fetch(imgSrc);
                    blob = await response.blob();
                } catch (e) {
                    // Fallback: open in new tab
                    log('Opening image ' + (i + 1) + ' in new tab', 'warning');
                    window.open(imgSrc, '_blank');
                    downloaded++;
                    await sleep(500);
                    continue;
                }

                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'whisk-image-' + (i + 1) + '-' + Date.now() + '.png';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);

                downloaded++;
                log('Downloaded ' + (i + 1) + '/' + generatedImages.length, 'success');
                await sleep(500);
            } catch (err) {
                failed++;
                log('Failed to download image ' + (i + 1) + ': ' + err.message, 'error');
            }
        }

        log('✅ Download complete! ' + downloaded + ' success, ' + failed + ' failed', 'success');
    }

    function exportResults() {
        if (results.length === 0) {
            alert('No results to export');
            return;
        }

        const csv = 'Prompt,Status,Error\\n' + results.map(r =>
            '"' + r.prompt.replace(/"/g, '""') + '","' + r.status + '","' + (r.error || '') + '"'
        ).join('\\n');

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'whisk-results-' + Date.now() + '.csv';
        a.click();
        URL.revokeObjectURL(url);

        log('Results exported to CSV', 'success');
    }

    // Initialize after page load
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(createUI, 2000));
    } else {
        setTimeout(createUI, 2000);
    }
})();
    `;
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
            error: 'Too many requests. Please wait a moment and try again.'
        });
    }

    try {
        // Return the open source script code directly - no validation needed
        return res.status(200).json({
            success: true,
            code: getScriptCode()
        });

    } catch (error) {
        console.error('Error:', error);
        return res.status(500).json({ error: 'Server error' });
    }
}
