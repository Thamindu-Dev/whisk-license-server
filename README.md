# Whisk License Server

License validation server for Whisk Bulk Prompter userscript with server-side encryption and auto-update support.

## 📁 Project Structure

```
whisk-license-server/
├── api/
│   ├── validate.js        # License validation + encrypted code delivery
│   ├── decrypt.js         # Code decryption endpoint
│   ├── activate.js        # Device activation endpoint
│   ├── version.js         # Version check + force-update API
│   └── admin/
│       ├── licenses.js    # Admin license management
│       └── stats.js       # Dashboard statistics
├── admin/
│   └── index.html         # Admin dashboard UI
├── userscript/
│   └── whisk-bulk-prompter.user.js   # Obfuscated Tampermonkey loader
├── package.json
├── vercel.json
└── README.md
```

## 🔒 Security Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  User Browser   │────▶│  Vercel Server   │────▶│    Supabase     │
│  (Tampermonkey) │     │  (API Functions) │     │   (Database)    │
└─────────────────┘     └──────────────────┘     └─────────────────┘
        │                        │
        │  1. Validate License   │
        │◀──────────────────────▶│
        │                        │
        │  2. Get Encrypted Code │
        │◀───────────────────────│
        │                        │
        │  3. Decrypt & Execute  │
        │◀───────────────────────│
```

| Layer | Protection |
|-------|------------|
| **Loader Script** | 🔒 Obfuscated (variable names, base64 encoding) |
| **API URLs** | 🔒 Base64 encoded in loader |
| **Actual Code** | 🔒 AES-256-CBC encrypted on server |
| **License Validation** | 🔒 Server-side with device fingerprinting |
| **Updates** | 🔒 Force-update capability for critical fixes |

## 🗄️ Database (Supabase)

Tables:
- `licenses` - License keys and their details
- `activations` - Device activations for each license
- `validation_logs` - API request logs
- `service_settings` - Global settings (service toggle, maintenance mode)

## 🚀 Deployment

### 1. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com)
2. Note your Project URL and Service Role Key

### 2. Deploy to Vercel

1. Import GitHub repo at [vercel.com/new](https://vercel.com/new)
2. Add Environment Variables:

| Variable | Description |
|----------|-------------|
| `SUPABASE_URL` | `https://your-project.supabase.co` |
| `SUPABASE_SERVICE_KEY` | Supabase service role key |
| `ENCRYPTION_SECRET` | Random 32+ char string for AES |
| `ADMIN_SECRET` | Admin dashboard password |

3. Deploy!

## 📡 API Endpoints

### Validate License
```bash
POST /api/validate
Content-Type: application/json

{
  "licenseKey": "WHISK-PRO-2024-XXXXXXXX",
  "deviceFingerprint": "device-id-123"
}
```

### Check Version (Force Update Support)
```bash
GET /api/version?v=5.0

Response:
{
  "currentVersion": "5.2",
  "minRequiredVersion": "5.0",
  "forceUpdate": false,
  "isOutdated": true,
  "needsUpdate": false,
  "downloadUrl": "https://..."
}
```

### Admin Stats
```bash
GET /api/admin/stats
Authorization: Bearer YOUR-ADMIN-SECRET
```

### Admin License Management
```bash
GET/POST/PUT/PATCH/DELETE /api/admin/licenses
Authorization: Bearer YOUR-ADMIN-SECRET
```

## 🔄 Auto-Update System

The userscript includes auto-update via Tampermonkey:

```javascript
// @updateURL    https://your-server.vercel.app/userscript/whisk-bulk-prompter.user.js
// @downloadURL  https://your-server.vercel.app/userscript/whisk-bulk-prompter.user.js
```

### To Push Updates:

1. **Edit** `userscript/whisk-bulk-prompter.user.js`
2. **Bump** `@version` in header (e.g., `5.2` → `5.3`)
3. **Push** to GitHub → Vercel auto-deploys
4. Users get notified by Tampermonkey

### To Force Critical Updates:

Edit `api/version.js`:
```javascript
const versionInfo = {
    currentVersion: '5.3',
    minRequiredVersion: '5.2',  // Block older versions
    forceUpdate: true,          // Force immediate update
    updateMessage: 'Critical security fix required!'
};
```

## 🛡️ Admin Dashboard

Access at: `https://your-server.vercel.app/admin`

Features:
- ✅ View all licenses with counts
- ✅ Create/edit/delete licenses
- ✅ Suspend/revoke/reactivate licenses
- ✅ Extend expiry dates
- ✅ Upgrade/downgrade tiers
- ✅ View activation statistics
- ✅ Toggle service on/off
- ✅ Enable maintenance mode

## ⚙️ License Tiers

| Feature | Free | Pro |
|---------|------|-----|
| Max Prompts | 10 | 1000 |
| Auto Download | ❌ | ✅ |
| CSV Import | ❌ | ✅ |
| Export Results | ❌ | ✅ |
| Max Devices | 1 | 3 |
| Validity | 30 days | 1 year |

## 📦 Install Userscript

**For Users:**
1. Install [Tampermonkey](https://www.tampermonkey.net/)
2. Open: `https://your-server.vercel.app/userscript/whisk-bulk-prompter.user.js`
3. Click "Install"
4. Enter license key when prompted

**Install URL:**
```
https://whisk-license-server-v458.vercel.app/userscript/whisk-bulk-prompter.user.js
```

## 🔒 Security Notes

- ⚠️ Keep `SUPABASE_SERVICE_KEY` secret - never expose client-side
- ⚠️ Use strong `ENCRYPTION_SECRET` (32+ characters, random)
- ⚠️ Use strong `ADMIN_SECRET` for dashboard
- ✅ Actual code is AES-256-CBC encrypted
- ✅ Loader script is obfuscated
- ✅ Device fingerprinting prevents key sharing
- ✅ Force-update blocks compromised versions

## 📄 License

MIT
