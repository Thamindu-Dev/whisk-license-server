# Standalone Installation Guide (No Server Required)

This guide shows you how to use Whisk Bulk Prompter **without any server** - just copy and paste into Tampermonkey on your PC.

## ⚠️ Important: Platform Compatibility

| Platform | Status | Notes |
|----------|--------|-------|
| **Windows PC** | ✅ Works | Full support with Tampermonkey |
| **Mac PC** | ✅ Works | Full support with Tampermonkey |
| **Linux PC** | ✅ Works | Full support with Tampermonkey |
| **iOS (iPhone/iPad)** | ❌ **Does NOT work** | See iOS section below for alternatives |
| **Android** | ⚠️ Limited | May work with Kiwi Browser + Tampermonkey |

## Why iOS Doesn't Work

The userscript requires advanced browser features that iOS Safari doesn't support:

1. **No Userscript Support** - Safari on iOS doesn't allow userscript extensions
2. **React Manipulation** - The script needs to manipulate React components, which is restricted on iOS
3. **Background Processing** - iOS limits background JavaScript execution
4. **Download API** - iOS Safari has limited support for programmatic downloads
5. **localStorage Access** - More restricted on iOS

**For detailed technical explanation and alternatives, see [IOS_LIMITATIONS.md](IOS_LIMITATIONS.md)**

## iOS Alternatives

If you're on iOS, here are your options:

### Option 1: Use a PC/Mac (Recommended)
- Use a computer with Tampermonkey installed
- Run your bulk generations there
- Export images and transfer to iOS via AirDrop/iCloud

### Option 2: Remote Desktop
- Use Chrome Remote Desktop or similar
- Access your PC from iOS device
- Run the script remotely

### Option 3: Android Tablet
- Use an Android tablet with Kiwi Browser
- Install Tampermonkey
- Follow the Android instructions below

## PC Installation (Windows, Mac, Linux)

### Step 1: Install Tampermonkey

1. Open your browser (Chrome, Edge, Firefox, etc.)
2. Go to [tampermonkey.net](https://www.tampermonkey.net/)
3. Download and install Tampermonkey for your browser
4. Click the Tampermonkey icon in your browser toolbar to verify it's installed

### Step 2: Get the Standalone Script

**Option A: Download the file**
1. Go to: `userscript/whisk-bulk-prompter-standalone.user.js`
2. Download the file to your computer

**Option B: Copy from GitHub**
1. Open the standalone script file on GitHub
2. Click "Raw" to view the raw code
3. Select all (Ctrl+A) and copy (Ctrl+C)

### Step 3: Install the Script

1. Click the Tampermonkey icon in your browser
2. Select "Create a new script..."
3. **Delete all existing code** in the editor
4. **Paste the standalone script** (Ctrl+V)
5. Press **Ctrl+S** (or Cmd+S on Mac) to save

Your script is now installed! The Tampermonkey icon should show a number indicating active scripts.

### Step 4: Verify Installation

1. Click the Tampermonkey icon
2. You should see "Whisk Bulk Prompter - Standalone" in the list
3. Visit [labs.google/fx/tools/whisk](https://labs.google/fx/tools/whisk)
4. The panel should appear automatically after 2 seconds

## Android Installation (Limited Support)

**Requirements:**
- Android 8.0 or higher
- Kiwi Browser (recommended) or Firefox

### Step 1: Install Kiwi Browser
1. Open Google Play Store
2. Search for "Kiwi Browser"
3. Install and open Kiwi Browser

### Step 2: Install Tampermonkey on Android
1. In Kiwi Browser, visit [tampermonkey.net](https://www.tampermonkey.net/)
2. Download Tampermonkey for Chrome
3. Install the extension
4. Grant necessary permissions

### Step 3: Install the Script
1. Visit your hosted script URL or open the standalone file
2. Tampermonkey should detect it automatically
3. Click "Install"

**Note:** Android support is limited. Some features may not work reliably.

## Usage Guide

### First Time Setup

1. **Open Whisk AI**: Visit [labs.google/fx/tools/whisk](https://labs.google/fx/tools/whisk)
2. **Wait for the panel**: The bulk prompter panel appears on the right after 2 seconds
3. **Configure settings**: Click ⚙️ to adjust delays and retries

### Running Bulk Generations

1. **Enter Prompts**:
   - Type prompts directly (one per line)
   - Or click "Choose File" to import CSV

2. **Select Preset** (optional):
   - **Conservative**: 40-60s delay (safer)
   - **Balanced**: 25-35s delay (default)
   - **Aggressive**: 15-25s delay (faster)
   - **Testing**: 5-10s delay (testing only)

3. **Click Start**: Begin generation

4. **Monitor Progress**:
   - Watch the log panel for real-time updates
   - Progress bar shows completion percentage

5. **Download Images**:
   - Click "Download All Created" when done
   - Images download to your Downloads folder

### CSV Import Format

Create a CSV file (`prompts.csv`) with your prompts:

```
A cat wearing sunglasses
A dog playing piano
A bird eating pizza
```

Or with a header:
```
prompt
A cat wearing sunglasses
A dog playing piano
A bird eating pizza
```

## Troubleshooting

### Script Not Appearing

**Check:**
1. Tampermonkey is enabled (icon should be colorful, not gray)
2. Script is enabled in Tampermonkey dashboard
3. You're on the correct URL: `labs.google/fx/tools/whisk`
4. Wait 2-3 seconds for the panel to appear
5. Refresh the page (F5)

**Fix:**
- Open Tampermonkey dashboard
- Find "Whisk Bulk Prompter"
- Make sure the toggle is ON (green)
- Check the browser console for errors (F12)

### "Input Field Not Found" Error

**Cause:** Page not fully loaded or Whisk UI changed

**Fix:**
1. Wait for the page to fully load
2. Refresh the page
3. Make sure you're on the Whisk generation page
4. Check if you can see the prompt input field manually

### Images Not Downloading

**Check:**
1. Browser download permissions
2. Pop-up blocker (disable for Whisk)
3. Download folder location

**Fix:**
- Some images may open in new tabs (fallback)
- Manually save from those tabs
- Check browser download settings

### Settings Not Saving

**Cause:** localStorage disabled or cleared

**Fix:**
1. Check if localStorage is enabled:
   - Press F12 → Application/Storage → Local Storage
   - Look for `whisk_config` and `whisk_stats`
2. Don't use private/incognito mode
3. Don't clear browser data

### Script Updates

Since there's no server, updates are manual:

1. Check GitHub for new versions
2. Open Tampermonkey dashboard
3. Find "Whisk Bulk Prompter - Standalone"
4. Click "Edit"
5. Delete old code
6. Paste new code
7. Save (Ctrl+S)

## Advanced Usage

### Custom Delays

For very slow connections or avoiding rate limits:

1. Open Settings (⚙️)
2. Set Min Delay: `60000` (60 seconds)
3. Set Max Delay: `90000` (90 seconds)
4. Set Retry Attempts: `5`
5. Click Save

### Batch Processing

For large prompt lists (100+):

1. Use Conservative preset
2. Process in batches of 50
3. Download images after each batch
4. Clear and start next batch

### Statistics Tracking

The script tracks:
- Total prompts run
- Success/failure counts
- Captured images

View in the panel under "Session" and "Total" statistics.

Reset anytime from Settings → Reset Stats.

## Browser Compatibility

| Browser | Status | Notes |
|---------|--------|-------|
| Chrome | ✅ Best | Full support |
| Edge | ✅ Good | Full support |
| Firefox | ✅ Good | Full support |
| Brave | ✅ Good | Full support (disable Shields for Whisk) |
| Opera | ✅ Good | Full support |
| Safari (Mac) | ⚠️ Limited | May work, but Chrome recommended |
| Vivaldi | ✅ Good | Full support |

## Security & Privacy

### What This Script Does

- ✅ Runs locally in your browser
- ✅ No data sent to external servers
- ✅ No tracking or analytics
- ✅ No authentication required
- ✅ Open source code

### What It Doesn't Do

- ❌ Doesn't collect personal data
- ❌ Doesn't connect to external servers (except Google Whisk)
- ❌ Doesn't modify other websites
- ❌ Doesn't show ads

### Permissions Required

The script requests minimal permissions:
- `GM_addStyle` - Add styles to the page
- `GM_notification` - Show notifications (optional)
- Access to Google Whisk domain

## Performance Tips

### For Best Results

1. **Close other tabs** - Frees up memory
2. **Use Conservative preset** - More reliable
3. **Process in batches** - 50 prompts at a time
4. **Clear cache regularly** - Prevents slowdowns
5. **Use Chrome/Edge** - Best performance

### For Speed

1. **Use Aggressive preset** - Faster but risky
2. **Clear log panel** - Reduces memory
3. **Restart browser** - If running slow
4. **Disable unnecessary extensions** - Fewer conflicts

## FAQ

**Q: Do I need a server?**
A: No! The standalone version works completely offline (except for accessing Whisk).

**Q: Will this get me banned?**
A: The script mimics human behavior with random delays. Use Conservative preset to be safer.

**Q: Can I use this on multiple computers?**
A: Yes! Just install Tampermonkey and the script on each computer.

**Q: How do I uninstall?**
A: Tampermonkey Dashboard → Find script → Click trash icon → Delete

**Q: Can I modify the script?**
A: Yes! It's open source. Edit in Tampermonkey dashboard.

**Q: Why is iOS not supported?**
A: iOS Safari doesn't support userscripts or the advanced browser features needed.

**Q: Will there be an iOS app?**
A: Not planned. iOS restrictions prevent this type of automation.

**Q: Can I share this with friends?**
A: Yes! It's open source. Share the script file freely.

## Need Help?

1. Check the [Troubleshooting](#troubleshooting) section
2. Search existing GitHub issues
3. Create a new issue with:
   - Your browser and version
   - Your operating system
   - Error messages (from browser console - F12)
   - Steps to reproduce the problem

---

**Remember:** This is a PC-only tool. For mobile/iOS, use a computer or consider the alternatives listed above.
