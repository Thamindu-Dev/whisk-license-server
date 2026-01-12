// ==UserScript==
// @name         Whisk Bulk Prompter - Open Source
// @namespace    http://tampermonkey.net/
// @version      6.0
// @description  Open source bulk prompting tool for Whisk AI - No license required
// @author       Open Source
// @match        https://labs.google/fx/tools/whisk*
// @match        https://labs.google.com/fx/tools/whisk*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        GM_notification
// @grant        GM_addStyle
// @connect      *
// @updateURL    https://whisk-license-server-v458.vercel.app/userscript/whisk-bulk-prompter.user.js
// @downloadURL  https://whisk-license-server-v458.vercel.app/userscript/whisk-bulk-prompter.user.js
// ==/UserScript==

(function() {
    'use strict';

    const API_BASE = window.location.hostname.includes('vercel.app')
        ? 'https://whisk-license-server-v458.vercel.app'
        : 'http://localhost:3000';

    async function loadScriptFromServer() {
        try {
            const response = await fetch(API_BASE + '/api/validate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({})
            });
            const data = await response.json();
            if (data.success && data.code) {
                eval(data.code);
            } else {
                throw new Error('Invalid response from server');
            }
        } catch (error) {
            console.error('[Whisk] Failed to load script:', error);
            // Fallback: Load the script directly if server fails
            loadScriptDirectly();
        }
    }

    function loadScriptDirectly() {
        // Embedded fallback script - same functionality without server call
        const CONFIG = {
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
        let generatedImages = [];

        const sleep = (ms) => new Promise(r => setTimeout(r, ms));
        const randomDelay = () => Math.floor(Math.random() * (CONFIG.maxDelay - CONFIG.minDelay + 1)) + CONFIG.minDelay;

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
                document.getElementById('whisk-status').textContent = currentIndex + '/' + prompts.length + ' (' + percent + '%)';
            }
        }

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
            panel.innerHTML = `
                <div style="position:fixed;top:10px;right:10px;width:400px;background:#1a1a2e;border-radius:12px;padding:20px;box-shadow:0 8px 32px rgba(0,0,0,0.3);z-index:10000;font-family:Arial,sans-serif;color:#fff;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:15px;">
                        <h3 style="margin:0;color:#00d9ff;">⚡ Whisk Bulk Prompter</h3>
                        <span style="background:#00d9ff;color:#000;padding:2px 8px;border-radius:4px;font-size:12px;">Open Source</span>
                        <button id="whisk-close" style="background:none;border:none;color:#00d9ff;font-size:20px;cursor:pointer;margin-left:auto;">✕</button>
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
            `;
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

            log('Whisk Bulk Prompter Ready - Open Source Version', 'success');
        }

        function handleCSV(e) {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (evt) => {
                const lines = evt.target.result.split(/\r?\n/).filter(l => l.trim());
                const hasHeader = lines[0]?.toLowerCase().includes('prompt');
                const data = hasHeader ? lines.slice(1) : lines;
                document.getElementById('whisk-prompts').value = data.join('\n');
                log('Loaded ' + data.length + ' prompts from CSV', 'success');
            };
            reader.readAsText(file);
        }

        async function startProcess() {
            prompts = document.getElementById('whisk-prompts').value.split('\n').filter(p => p.trim());
            if (prompts.length === 0) { alert('Enter at least one prompt'); return; }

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
                    await sleep(500);
                } catch (err) {
                    log('Failed to download image ' + (i + 1) + ': ' + err.message, 'error');
                }
            }

            log('✅ Download complete!', 'success');
        }

        function exportResults() {
            if (results.length === 0) { alert('No results'); return; }
            const csv = 'Prompt,Status,Error\n' + results.map(r => '"' + r.prompt.replace(/"/g, '""') + '","' + r.status + '","' + (r.error || '') + '"').join('\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'whisk-results-' + Date.now() + '.csv';
            a.click();
        }

        setTimeout(createUI, 2000);
    }

    // Initialize
    setTimeout(() => {
        loadScriptFromServer();
    }, 1000);

})();
