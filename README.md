# Whisk License Server

License validation server for Whisk Bulk Prompter userscript.

## 📁 Project Structure

```
whisk-license-server/
├── api/
│   ├── validate.js      # License validation endpoint
│   ├── decrypt.js       # Code decryption endpoint
│   └── activate.js      # Device activation endpoint
├── scripts/
│   └── generate-license.js   # License key generator
├── userscript/
│   └── whisk-bulk-prompter.user.js   # Tampermonkey script
├── package.json
├── vercel.json
└── README.md
```

## 🚀 Deployment Steps

### 1. Install Vercel CLI

```bash
npm install -g vercel
```

### 2. Login to Vercel

```bash
vercel login
```

### 3. Deploy

```bash
cd whisk-license-server
vercel --prod
```

### 4. Set Environment Variables

In Vercel Dashboard → Settings → Environment Variables:

```
ENCRYPTION_SECRET=your-super-secret-key-change-this-to-something-random
```

### 5. Update Userscript URLs

After deployment, update these URLs in `userscript/whisk-bulk-prompter.user.js`:

```javascript
const LICENSE_API = 'https://your-project-name.vercel.app/api/validate';
const DECRYPT_API = 'https://your-project-name.vercel.app/api/decrypt';
```

## 🔑 Generate License Keys

```bash
node scripts/generate-license.js
```

## 📦 Install Userscript

1. Install [Tampermonkey](https://www.tampermonkey.net/) browser extension
2. Click on Tampermonkey icon → Create new script
3. Copy contents from `userscript/whisk-bulk-prompter.user.js`
4. Save (Ctrl+S)

## 🧪 Test Endpoints

### Validate License
```bash
curl -X POST https://your-project.vercel.app/api/validate \
  -H "Content-Type: application/json" \
  -d '{"licenseKey": "WHISK-PRO-2024-ABCD1234", "deviceFingerprint": "test-123"}'
```

### Activate Device
```bash
curl -X POST https://your-project.vercel.app/api/activate \
  -H "Content-Type: application/json" \
  -d '{"licenseKey": "WHISK-PRO-2024-ABCD1234", "deviceFingerprint": "test-123"}'
```

## ⚙️ Configuration

### License Tiers

| Feature | Free | Pro |
|---------|------|-----|
| Max Prompts | 10 | 1000 |
| Auto Download | ❌ | ✅ |
| CSV Import | ❌ | ✅ |
| Export Results | ❌ | ✅ |
| Max Devices | 1 | 3 |
| Validity | 30 days | 1 year |

## 🔒 Security Notes

- Change `ENCRYPTION_SECRET` in production
- Use a real database (MongoDB/PostgreSQL) instead of in-memory storage
- Implement rate limiting
- Add request validation
- Consider IP-based restrictions

## 📄 License

MIT
