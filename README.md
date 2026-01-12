# Whisk Bulk Prompter - Open Source

Open source bulk prompting tool for Whisk AI with unlimited image generation, CSV import, batch download, and user-configurable settings.

## ✨ Features

- **Unlimited Bulk Prompts** - Generate hundreds of images in sequence with no limits
- **CSV Import** - Load prompts from CSV files for batch processing
- **Auto Image Capture** - Automatically captures generated images
- **Bulk Download** - Download all created images at once
- **Progress Tracking** - Real-time progress bar and detailed log panel
- **Export Results** - Export generation results to CSV
- **No License Required** - Completely open source, no restrictions
- **Auto-Retry** - Automatically retries failed generations (configurable)
- **Statistics Tracking** - Track total prompts, success rate over time
- **Configuration Presets** - Choose from Conservative, Balanced, Aggressive, or Testing modes
- **Custom Settings** - Fine-tune delays, retries, and other parameters
- **Better Error Handling** - User-friendly error messages and recovery options

## 📁 Project Structure

```
whisk-bulk-prompter/
├── api/
│   ├── validate.js        # Script delivery endpoint
│   └── version.js         # Version check for auto-updates
├── userscript/
│   ├── whisk-bulk-prompter.user.js              # Hosted version (with server)
│   └── whisk-bulk-prompter-standalone.user.js  # Standalone (no server needed!)
├── DEPLOYMENT.md          # Detailed self-hosting guide
├── STANDALONE.md          # Standalone installation guide (PC only, no server)
├── IOS_LIMITATIONS.md     # Why iOS doesn't work and alternatives
├── package.json
├── vercel.json
└── README.md
```

## 🚀 Quick Start

### Deploy to Vercel (Recommended)

1. Push this code to GitHub
2. Import your repository at [vercel.com/new](https://vercel.com/new)
3. Click "Deploy" - No configuration needed!

Your userscript will be available at:
```
https://your-project.vercel.app/userscript/whisk-bulk-prompter.user.js
```

**Need more deployment options?** See [DEPLOYMENT.md](DEPLOYMENT.md) for:
- Netlify
- Cloudflare Pages
- Railway
- Render
- Self-hosted VPS
- Docker deployment

## ⚠️ Platform Compatibility

| Platform | Support |
|----------|---------|
| **Windows PC** | ✅ Full Support |
| **Mac PC** | ✅ Full Support |
| **Linux PC** | ✅ Full Support |
| **iOS (iPhone/iPad)** | ❌ **NOT Supported** - See [IOS_LIMITATIONS.md](IOS_LIMITATIONS.md) for why |
| **Android** | ⚠️ Limited - Kiwi Browser + Tampermonkey required |

**Important:** iOS userscript apps/extensions CANNOT run this script due to fundamental iOS limitations. **See [IOS_LIMITATIONS.md](IOS_LIMITATIONS.md)** for detailed explanation and alternatives.

**Quick Start (No Server Needed):** See [STANDALONE.md](STANDALONE.md) for copy-paste installation on PC.

## 📦 Installation

### Option 1: Standalone (No Server - Recommended for PC)

1. Install [Tampermonkey](https://www.tampermonkey.net/) browser extension
2. Open `userscript/whisk-bulk-prompter-standalone.user.js`
3. Copy the entire script
4. In Tampermonkey, click "Create a new script"
5. Paste the code and save
6. Visit [labs.google/fx/tools/whisk](https://labs.google/fx/tools/whisk)

**See [STANDALONE.md](STANDALONE.md) for detailed instructions.**

### Option 2: Hosted Version

1. Install [Tampermonkey](https://www.tampermonkey.net/) browser extension
2. Open the userscript URL:
   - Production: `https://whisk-license-server-v458.vercel.app/userscript/whisk-bulk-prompter.user.js`
   - Or your own deployed URL
3. Click "Install" in Tampermonkey
4. Visit [labs.google/fx/tools/whisk](https://labs.google/fx/tools/whisk)
5. The bulk prompter panel will appear automatically

**Install URL:**
```
https://whisk-license-server-v458.vercel.app/userscript/whisk-bulk-prompter.user.js
```

## 📖 How to Use

### Basic Usage

1. **Enter Prompts** - Type or paste prompts (one per line) in the text area
2. **Import CSV** - Or load prompts from a CSV file
3. **Click Start** - Begin bulk generation
4. **Monitor Progress** - Watch real-time progress in the log panel
5. **Download Images** - Click "Download All Created" to save all images
6. **Export Results** - Export generation results to CSV for analysis

### Settings Panel (⚙️)

Click the settings button (⚙️) to configure:

**Presets:**
- **Conservative** - Slower but safer (40-60s delay, 5 retries)
- **Balanced** - Default settings (25-35s delay, 3 retries)
- **Aggressive** - Faster but may trigger limits (15-25s delay, 2 retries)
- **Testing** - For testing only (5-10s delay, 1 retry)

**Custom Settings:**
- **Min Delay** - Minimum wait time between prompts (milliseconds)
- **Max Delay** - Maximum wait time between prompts (milliseconds)
- **Retry Attempts** - Number of times to retry failed generations

Settings are saved to your browser's localStorage and persist across sessions.

### Statistics

The panel displays:
- Session statistics (success/failed for current batch)
- Lifetime statistics (total success/failed across all uses)
- Number of captured images

Reset statistics anytime from the settings panel.

### CSV Format

CSV files should have one prompt per line:

**Simple list:**
```csv
A cat wearing sunglasses
A dog playing piano
A bird eating pizza
```

**With header:**
```csv
prompt
A cat wearing sunglasses
A dog playing piano
A bird eating pizza
```

## 🎨 UI Features

### Main Panel Controls
- **⚙️ Settings** - Open configuration panel
- **▶ Start** - Begin bulk prompt generation
- **⏹ Stop** - Stop current generation
- **🗑 Clear** - Clear prompts and reset
- **📥 Export** - Export results to CSV
- **⬇️ Download All** - Download all captured images

### Configuration Panel
- Choose from presets or custom settings
- Adjust delays and retry attempts
- Reset statistics
- Settings persist across sessions

### Progress Bar
- Shows current generation progress
- Displays completion percentage
- Updates in real-time

### Log Panel
- Color-coded messages (info, success, error, warning)
- Timestamps for each action
- Scrollable history
- Detailed error messages

## ⚙️ Configuration

### Default Settings

```javascript
minDelay: 25000,        // 25 seconds
maxDelay: 35000,        // 35 seconds
retryAttempts: 3,       // 3 retries per prompt
```

### Customization

All settings can be modified through the UI:
1. Click the ⚙️ settings button
2. Choose a preset or set custom values
3. Click "Save"
4. Settings persist in your browser

## 🛠️ Development

### Local Development

1. Clone the repository:
```bash
git clone https://github.com/your-username/whisk-bulk-prompter.git
cd whisk-bulk-prompter
```

2. Install dependencies:
```bash
npm install
```

3. Run locally:
```bash
npm run dev
```

4. Update the `API_BASE` URL in the userscript for local testing

### Modifying the Script

The main script code is in `api/validate.js` in the `getScriptCode()` function. You can modify:
- UI styling and colors
- Delay timings
- Retry logic
- Image selectors
- Button selectors
- Presets

## 📡 API Endpoints

### Get Script Code
```bash
POST /api/validate
Content-Type: application/json

{}
```

Response:
```json
{
  "success": true,
  "code": "// The script code..."
}
```

### Check Version
```bash
GET /api/version?v=6.0
```

Response:
```json
{
  "currentVersion": "6.0",
  "minRequiredVersion": "6.0",
  "isOutdated": false,
  "needsUpdate": false,
  "changelog": [...]
}
```

## 🔄 Updates

The userscript includes auto-update via Tampermonkey:

```javascript
// @updateURL    https://your-server.vercel.app/userscript/whisk-bulk-prompter.user.js
// @downloadURL  https://your-server.vercel.app/userscript/whisk-bulk-prompter.user.js
```

### To Push Updates:

1. Edit `userscript/whisk-bulk-prompter.user.js` or `api/validate.js`
2. Bump `@version` in the userscript header
3. Push to GitHub → Vercel auto-deploys
4. Users get notified by Tampermonkey

### To Update Version Info:

Edit `api/version.js`:
```javascript
const versionInfo = {
    currentVersion: '6.1',
    minRequiredVersion: '6.0',
    forceUpdate: false,
    changelog: [
        { version: '6.1', date: '2026-01-15', changes: ['New feature'] }
    ]
};
```

## 🔧 Troubleshooting

### Script not loading
- Check browser console for errors
- Verify Tampermonkey is enabled
- Ensure you're on the correct URL (labs.google/fx/tools/whisk)
- Try clearing browser cache

### Settings not saving
- Check if localStorage is enabled in your browser
- Clear browser cache and try again
- Check browser console for localStorage errors

### Images not downloading
- Check browser popup blocker
- Ensure images have finished generating before downloading
- Some images may open in new tabs if download fails (fallback behavior)
- Try downloading images one at a time if bulk download fails

### Prompts not processing
- Verify input fields are detected (check log panel)
- Ensure submit button is found (check log panel)
- Try reducing delay between prompts
- Check if page is fully loaded
- Try a different preset (Conservative for safer operation)

### "Input field not found" error
- Make sure you're on the correct page
- Wait for the page to fully load
- Refresh the page and try again
- Check if Whisk UI has changed (selectors may need updating)

## 🚀 Performance Tips

### For Best Results

1. **Use Conservative preset** - Slower but more reliable
2. **Clear cache regularly** - Prevents memory issues
3. **Download images in batches** - After every 50 images
4. **Use shorter prompts** - Faster processing
5. **Run during off-peak hours** - Less server load

### For Maximum Speed

1. **Use Aggressive preset** - Faster but may trigger limits
2. **Clear log panel** - Reduces memory usage
3. **Close other tabs** - Frees up browser resources
4. **Use a modern browser** - Better performance

## 🆕 What's New in v6.0

- ✅ **Fully Open Source** - No license, no restrictions
- ✅ **Configuration Panel** - UI for adjusting settings
- ✅ **Presets** - Quick configuration options
- ✅ **Statistics Tracking** - Track your usage over time
- ✅ **Better Error Handling** - Clearer error messages
- ✅ **Improved Image Detection** - More reliable image capture
- ✅ **Fallback Downloads** - Opens images in tabs if download fails
- ✅ **Persistent Settings** - Settings saved across sessions

## 📄 License

MIT License - Feel free to use, modify, and distribute as you wish.

## 🤝 Contributing

Contributions are welcome! Feel free to:
- Report bugs
- Suggest features
- Submit pull requests
- Improve documentation
- Add new presets
- Fix bugs

## ⭐ Star the Project

If you find this useful, please consider starring the repository!

## 📚 Additional Documentation

- [DEPLOYMENT.md](DEPLOYMENT.md) - Detailed self-hosting guide for all platforms
- [STANDALONE.md](STANDALONE.md) - Standalone installation guide (PC only, no server needed)
- [IOS_LIMITATIONS.md](IOS_LIMITATIONS.md) - Why iOS doesn't work and alternatives for iOS users

---

**Note:** This is an open source project. No license key, payment, or registration is required to use all features.
