# Self-Hosting Guide

This guide covers deploying Whisk Bulk Prompter to various platforms. Choose the one that best fits your needs.

## Quick Start (Easiest)

### Option 1: Vercel (Recommended)

**Pros:** Zero configuration, automatic HTTPS, free tier, Git integration
**Time:** 2-3 minutes

1. Push your code to GitHub
2. Go to [vercel.com/new](https://vercel.com/new)
3. Import your repository
4. Click "Deploy"
5. That's it! No environment variables needed.

Your userscript will be available at:
```
https://your-project.vercel.app/userscript/whisk-bulk-prompter.user.js
```

### Option 2: Netlify

**Pros:** Zero configuration, automatic HTTPS, free tier, Git integration
**Time:** 3-5 minutes

1. Push your code to GitHub
2. Go to [netlify.com](https://netlify.com)
3. Click "Add new site" → "Import an existing project"
4. Connect your GitHub repository
5. Configure build settings:
   - **Build command:** (leave empty)
   - **Publish directory:** `.`
   - **Functions directory:** `api`
6. Click "Deploy site"

### Option 3: Cloudflare Pages

**Pros:** Global CDN, free tier, Git integration
**Time:** 3-5 minutes

1. Push your code to GitHub
2. Go to [dash.cloudflare.com](https://dash.cloudflare.com)
3. Go to Pages → Create a project
4. Connect to Git
5. Set build settings:
   - **Build command:** (leave empty)
   - **Build output directory:** `.`
6. Deploy

## Advanced Deployment

### Option 4: Railway

**Pros:** Simple, supports databases if needed later
**Time:** 3-5 minutes

1. Go to [railway.app](https://railway.app)
2. Click "New Project" → "Deploy from GitHub repo"
3. Select your repository
4. Railway will detect it's a Node.js project
5. Click "Deploy"

### Option 5: Render

**Pros:** Free tier, simple setup
**Time:** 5 minutes

1. Go to [render.com](https://render.com)
2. Click "New" → "Web Service"
3. Connect your GitHub repository
4. Configure:
   - **Environment:** Node
   - **Build Command:** (leave empty for static)
   - **Start Command:** `npm install -g vercel && vercel dev`
5. Deploy

## Self-Hosted (VPS/Server)

### Option 6: DigitalOcean / AWS / Generic VPS

**Pros:** Full control, cheapest at scale
**Time:** 15-30 minutes

#### Prerequisites
- Node.js 18+ installed
- Git installed
- A domain (optional, but recommended)

#### Steps

1. **Clone the repository:**
```bash
git clone https://github.com/your-username/whisk-bulk-prompter.git
cd whisk-bulk-prompter
```

2. **Install Vercel CLI:**
```bash
npm install -g vercel
```

3. **Deploy:**
```bash
vercel --prod
```

4. **Set up custom domain (optional):**
```bash
vercel domains add your-domain.com
```

### Option 7: Docker Deployment

**Prerequisites:** Docker installed

1. **Create a `Dockerfile`:**
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev"]
```

2. **Create `docker-compose.yml`:**
```yaml
version: '3.8'
services:
  app:
    build: .
    ports:
      - "3000:3000"
    restart: always
```

3. **Run:**
```bash
docker-compose up -d
```

### Option 8: Using Express (Custom Server)

1. **Install Express:**
```bash
npm install express
```

2. **Create `server.js`:**
```javascript
import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import validateRouter from './api/validate.js';
import versionRouter from './api/version.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.status(200).end();
    next();
});

app.use('/api/validate', validateRouter);
app.use('/api/version', versionRouter);
app.use('/userscript', express.static(join(__dirname, 'userscript')));

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
```

3. **Update `package.json`:**
```json
{
  "type": "module",
  "scripts": {
    "start": "node server.js"
  }
}
```

4. **Run:**
```bash
npm start
```

## Platform-Specific Notes

### Vercel
- No configuration needed
- Automatic HTTPS
- Free tier: 100GB bandwidth/month
- Max function execution: 10 seconds (Hobby), 60 seconds (Pro)

### Netlify
- Add `netlify.toml` for advanced config:
```toml
[functions]
  directory = "api"

[[redirects]]
  from = "/api/*"
  to = "/api/:splat"
  status = 200
```

### Cloudflare Pages
- Functions have CPU time limits
- May need to adjust for longer operations

### Railway/Render
- May have cold starts
- Check free tier limits

## Custom Domain Setup

### After deploying to any platform:

1. **Go to your DNS provider** (GoDaddy, Namecheap, Cloudflare, etc.)

2. **Add A record:**
```
Type: A
Name: @
Value: your-platform-ip
```

3. **Or add CNAME:**
```
Type: CNAME
Name: @
Value: your-project.vercel.app
```

4. **Configure in your deployment platform:**
   - Add your custom domain
   - Platform will provide SSL certificate automatically

## Environment Variables (Optional)

For most deployments, no environment variables are needed. However, if you want to customize:

### Custom URL
```bash
PUBLIC_URL=https://your-custom-domain.com
```

### Custom Port (for self-hosted)
```bash
PORT=8080
```

## Troubleshooting

### Build Fails
- Ensure Node.js version is 18+
- Check that `package.json` has `"type": "module"`
- Verify all files are committed to Git

### CORS Errors
- The API includes CORS headers
- If using custom domain, check platform CORS settings

### Functions Not Working
- Ensure `api/` directory structure is correct
- Check platform logs for errors
- Verify file extensions are `.js`

### Userscript Not Loading
- Clear browser cache
- Verify URL is correct
- Check browser console for errors
- Ensure Tampermonkey is enabled

## Performance Optimization

### For High Traffic

1. **Enable CDN:** All major platforms include this
2. **Cache headers:** Already configured in `vercel.json`
3. **Rate limiting:** Built into the API

### For Faster Responses

1. **Use platform Pro tier:** Longer execution times
2. **Optimize images:** Reduce payload sizes
3. **Minimize code:** Already minimal

## Cost Comparison

| Platform | Free Tier | Paid Tier Starting |
|----------|-----------|-------------------|
| Vercel | 100GB bandwidth | $20/month |
| Netlify | 100GB bandwidth | $19/month |
| Cloudflare | Unlimited bandwidth | $20/month |
| Railway | $5 free credit | $5/month |
| Render | Free (with limited hours) | $7/month |
| DigitalOcean | No free tier | $4/month |
| AWS (Lambda) | 1M free requests | Pay per use |

## Security Considerations

1. **Rate Limiting:** Built-in (10 req/min per IP)
2. **CORS:** Configured for cross-origin requests
3. **No Secrets:** Nothing sensitive to expose
4. **HTTPS:** Automatic on all platforms

## Monitoring

Most platforms provide built-in monitoring:

- **Vercel Analytics:** Deployments, bandwidth, errors
- **Netlify Analytics:** Page views, bandwidth
- **Cloudflare Analytics:** Requests, responses, errors

For custom monitoring, consider:
- Sentry (error tracking)
- LogRocket (session replay)
- Google Analytics (usage stats)

## Updates and Maintenance

### Automatic Updates
When using Vercel/Netlify/Cloudflare with Git integration:

1. Make changes to your code
2. Commit and push to GitHub
3. Platform auto-deploys

### Manual Updates
For self-hosted deployments:

```bash
git pull
npm install
# Restart your service
```

## Support

For deployment issues:
- Check platform documentation
- Review platform logs
- Open an issue on GitHub

---

**Note:** This project is designed to be simple and portable. If you encounter issues with a specific platform, consider trying another - the code works the same everywhere!
