# Why This Script Doesn't Work on iOS/iPhone

## The Short Answer

**This script cannot work on any iOS userscript app or extension** due to fundamental iOS limitations.

## Technical Reasons

### 1. No True Userscript Support on iOS Safari
iOS Safari doesn't allow extensions that can inject JavaScript into web pages. Unlike desktop browsers, iOS Safari's extension system is severely restricted.

### 2. iOS Userscript Apps Have Major Limitations

Apps that claim to support userscripts on iOS (like Userscripts for Safari, JavaScript Injector, etc.) cannot run this script because:

**Problem 1: React Component Manipulation**
```javascript
// This line doesn't work on iOS:
const nativeSetter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
```
iOS blocks accessing and modifying React component internals, which this script needs to function.

**Problem 2: Background Execution**
```javascript
await sleep(25000); // Wait 25 seconds
```
iOS kills/suspends background JavaScript execution after a few seconds to save battery. The script needs to run continuously for minutes or hours.

**Problem 3: No Download API**
```javascript
const a = document.createElement('a');
a.download = 'whisk-image.png';
a.click();
```
iOS Safari doesn't support programmatic downloads. This code simply doesn't do anything on iOS.

**Problem 4: localStorage Restrictions**
```javascript
localStorage.setItem('whisk_config', JSON.stringify(config));
```
iOS apps run in sandboxes that prevent proper localStorage access needed for saving settings and statistics.

**Problem 5: DOM Manipulation Limits**
iOS userscript injectors have read-only or limited DOM access. They can read the page but cannot properly interact with forms, buttons, and inputs.

### 3. No Desktop Tampermonkey Alternative

Tampermonkey on iOS is **NOT the same** as Tampermonkey on desktop:
- Desktop version: Full JavaScript injection and manipulation
- iOS version: Extremely limited, can't interact with React apps properly

## What Doesn't Work on iOS

| Feature | Works on PC | Works on iOS |
|---------|-------------|--------------|
| Finding input fields | ✅ Yes | ❌ No |
| Setting React values | ✅ Yes | ❌ No |
| Clicking buttons programmatically | ✅ Yes | ❌ No |
| Waiting between prompts | ✅ Yes | ❌ Suspended |
| Downloading images | ✅ Yes | ❌ No |
| Saving settings | ✅ Yes | ❌ No |
| Reading localStorage | ✅ Yes | ❌ Limited |

## iOS Alternatives That Won't Work

You might have tried these - they **won't** work for this script:

### ❌ Userscripts Safari Extension
- Can't manipulate React components
- Can't download files
- Limited background execution

### ❌ JavaScript Injector
- Read-only access to most sites
- No proper event triggering
- Can't bypass React's safeguards

### ❌ Bookmarklets
- Run once and stop
- Can't maintain state
- Killed by iOS after few seconds

### ❌ Safari Web Extensions
- Too restricted
- Can't access full DOM
- No download capability

### ❌ Any "Userscript" App from App Store
- All have the same limitations
- None can properly run this script

## Actual Working Alternatives for iPhone/iPad Users

### Option 1: Use a Computer (Recommended)

**Why this is the best option:**
- Full browser support
- Tampermonkey works perfectly
- All features available
- Can transfer results via AirDrop/iCloud

**Steps:**
1. Use a Windows PC, Mac, or Linux computer
2. Install Tampermonkey (follow STANDALONE.md)
3. Run your bulk generations
4. Download images to computer
5. Transfer to iPhone via:
   - AirDrop (if using Mac)
   - iCloud Drive
   - Google Drive
   - Email

### Option 2: Remote Desktop from iPhone

**Use your iPhone to control a computer:**

1. **Chrome Remote Desktop** (Free)
   - Set up on your PC/Mac
   - Install app on iPhone
   - Control computer remotely
   - Run the script on your computer

2. **AnyDesk** (Free for personal use)
   - Similar to Chrome Remote Desktop
   - Good performance

3. **TeamViewer**
   - Another popular option
   - Works well on iOS

### Option 3: Use an Android Tablet Instead

If you need mobile:

1. Get an Android tablet
2. Install Kiwi Browser
3. Install Tampermonkey for Android
4. Follow the Android instructions in STANDALONE.md

**Note:** Android support is still limited but better than iOS.

### Option 4: Manual Generation (The Only Pure iOS Way)

If you absolutely must use iPhone:

1. Open Whisk AI in Safari
2. Generate images one by one manually
3. Long-press each image to save
4. Repeat for each prompt

**This is slow but the only way that works purely on iOS.**

## Why There Won't Be an iOS Solution

### Apple's Design Philosophy

Apple intentionally restricts automation on iOS for:
- **Security:** Prevent malicious scripts
- **Battery Life:** Background processes drain battery
- **App Store Rules:** Automation apps compete with native functionality
- **User Experience:** Apple wants users to use apps, not scripts

### Technical Barriers

Even if someone wanted to create an iOS app:
- ❌ App Store would reject it (violates automation policies)
- ❌ Can't access other apps' data (sandboxing)
- ❌ Can't inject JavaScript into Safari (security)
- ❌ Would require jailbreaking (not practical for most users)

### What Would Be Needed

For this to work on iOS, Apple would need to:
- Allow full JavaScript injection in Safari
- Support Tampermonkey-level extension API
- Enable background JavaScript execution
- Allow programmatic file downloads

**This is extremely unlikely to happen.**

## FAQ

**Q: Will there be an iOS app version?**
A: No. App Store policies prevent automation apps like this.

**Q: Can I jailbreak my iPhone to make it work?**
A: Technically yes, but:
- Not recommended for most users
- Voids warranty
- Security risks
- Still difficult to set up

**Q: What about iOS 17/18/19 - will it work in future?**
A: No. These restrictions are fundamental to iOS design and won't change.

**Q: Does it work on iPad?**
A: Same limitations as iPhone. iPadOS has the same restrictions.

**Q: What about Safari Technology Preview?**
A: No. It has the same extension limitations.

**Q: Can I use a different browser on iOS?**
A: All browsers on iOS use Safari's WebKit engine (Apple requirement). Same limitations.

**Q: Will a Progressive Web App (PWA) work?**
A: No. PWAs on iOS have the same restrictions as regular web pages.

**Q: Can I use Scriptable or Shortcuts app?**
A: No. These can't interact with web pages the way this script needs to.

**Q: What if I use a remote desktop service?**
A: Yes! This is the best mobile solution. See Option 2 above.

## Bottom Line

**This script is and will remain PC-only.**

The reasons are:
1. iOS doesn't allow the necessary browser capabilities
2. Apple's security model prevents this type of automation
3. All iOS "userscript" solutions are too limited
4. These limitations are by design and won't change

**Your options:**
- Use a PC/Mac/Linux computer (recommended)
- Use remote desktop from iOS
- Use an Android tablet
- Generate manually on iOS

---

**If you need this functionality and only have an iOS device, the remote desktop solution (Option 2) is your best bet.** It lets you control a computer from your iPhone and run the script there.
