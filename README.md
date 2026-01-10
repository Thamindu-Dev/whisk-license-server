# Whisk License Server

License validation server for Whisk Bulk Prompter userscript.

## 📁 Project Structure

```
whisk-license-server/
├── api/
│   ├── validate.js        # License validation endpoint
│   ├── decrypt.js         # Code decryption endpoint
│   ├── activate.js        # Device activation endpoint
│   └── admin/
│       ├── licenses.js    # Admin license management
│       └── stats.js       # Dashboard statistics
├── admin/
│   └── index.html         # Admin dashboard UI
├── userscript/
│   └── whisk-bulk-prompter.user.js   # Tampermonkey script
├── package.json
├── vercel.json
└── README.md
```

## 🗄️ Database (Supabase)

This project uses Supabase PostgreSQL database with the following tables:

- `licenses` - License keys and their details
- `activations` - Device activations for each license
- `validation_logs` - API request logs
- `service_settings` - Global settings (service toggle, maintenance mode)

## 🚀 Deployment Steps

### 1. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com)
2. Note down your Project URL and Service Role Key
3. Run the database migrations (tables should already be created)

### 2. Install Vercel CLI

```bash
npm install -g vercel
```

### 3. Login to Vercel

```bash
vercel login
```

### 4. Set Environment Variables in Vercel

First, add secrets using Vercel CLI:

```bash
# Add Supabase URL
vercel secrets add supabase-url "https://your-project.supabase.co"

# Add Supabase Service Role Key
vercel secrets add supabase-service-key "your-service-role-key"

# Add Encryption Secret (generate a random string)
vercel secrets add encryption-secret "your-random-32-char-secret-key"

# Add Admin Secret (for admin dashboard)
vercel secrets add admin-secret "your-admin-password"
```

### 5. Deploy

```bash
cd whisk-license-server
vercel --prod
```

### 6. Verify Deployment

After deployment, your endpoints will be available at:
- `https://whisk-license-server.vercel.app/api/validate`
- `https://whisk-license-server.vercel.app/api/activate`
- `https://whisk-license-server.vercel.app/admin`

## 🔧 Environment Variables

| Variable | Description |
|----------|-------------|
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_KEY` | Supabase service role key (secret) |
| `ENCRYPTION_SECRET` | Secret key for AES encryption |
| `ADMIN_SECRET` | Password for admin dashboard |

## 📦 Install Userscript

1. Install [Tampermonkey](https://www.tampermonkey.net/) browser extension
2. Click on Tampermonkey icon → Create new script
3. Copy contents from `userscript/whisk-bulk-prompter.user.js`
4. Save (Ctrl+S)

## 🧪 Test Endpoints

### Validate License
```bash
curl -X POST https://whisk-license-server.vercel.app/api/validate \
  -H "Content-Type: application/json" \
  -d '{"licenseKey": "YOUR-LICENSE-KEY", "deviceFingerprint": "device-123"}'
```

### Activate Device
```bash
curl -X POST https://whisk-license-server.vercel.app/api/activate \
  -H "Content-Type: application/json" \
  -d '{"licenseKey": "YOUR-LICENSE-KEY", "deviceFingerprint": "device-123", "deviceName": "My Browser"}'
```

### Admin Stats
```bash
curl https://whisk-license-server.vercel.app/api/admin/stats \
  -H "Authorization: Bearer YOUR-ADMIN-SECRET"
```

## 🛡️ Admin Dashboard

Access the admin dashboard at `/admin`:

Features:
- View all licenses
- Create/edit/delete licenses
- Suspend/revoke licenses
- View activation statistics
- Toggle service on/off
- Enable maintenance mode

## ⚙️ License Tiers

| Feature | Free | Pro |
|---------|------|-----|
| Max Prompts | 10 | 1000 |
| Auto Download | ❌ | ✅ |
| CSV Import | ❌ | ✅ |
| Export Results | ❌ | ✅ |
| Max Devices | 1 | 3 |
| Validity | 30 days | 1 year |

## 🔒 Security Notes

- Keep `SUPABASE_SERVICE_KEY` secret - never expose it client-side
- Use a strong, random `ENCRYPTION_SECRET` (32+ characters)
- Use a strong `ADMIN_SECRET` for dashboard access
- Service role key has full database access - protect it!

## 📄 License

MIT
