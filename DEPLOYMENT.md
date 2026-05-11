# Deployment Guide - Fusion HCI TCO Calculator

## 🚀 Quick Deploy (Recommended: Vercel)

### Step 1: Test Locally First
```bash
cd ../Fusion-HCI-TCO
npm run dev
```
Visit `http://localhost:5173` to verify everything works.

### Step 2: Initialize Git Repository
```bash
# Initialize git (if not already done)
git init

# Add all files
git add .

# Commit
git commit -m "Initial commit - Fusion HCI TCO Calculator"
```

### Step 3: Push to GitHub
```bash
# Create a new repository on GitHub (github.com/new)
# Then connect and push:

git remote add origin https://github.com/YOUR-USERNAME/fusion-hci-tco.git
git branch -M main
git push -u origin main
```

### Step 4: Deploy to Vercel (Easiest - Auto-deploys on every push!)

1. **Go to [vercel.com](https://vercel.com)**
2. **Sign in with GitHub**
3. **Click "Add New Project"**
4. **Import your `fusion-hci-tco` repository**
5. **Vercel auto-detects Vite settings - just click "Deploy"**
6. **Done! You'll get a URL like: `https://fusion-hci-tco.vercel.app`**

✅ **Automatic Updates**: Every time you push to GitHub, Vercel automatically rebuilds and deploys!

---

## Alternative: Deploy to Netlify

1. **Go to [netlify.com](https://netlify.com)**
2. **Sign in with GitHub**
3. **Click "Add new site" → "Import an existing project"**
4. **Select your GitHub repository**
5. **Settings are auto-detected from `netlify.toml`**
6. **Click "Deploy site"**
7. **Get URL like: `https://fusion-hci-tco.netlify.app`**

✅ **Automatic Updates**: Every push to GitHub triggers a new deployment!

---

## Alternative: Deploy to GitHub Pages

```bash
# Install gh-pages package
npm install --save-dev gh-pages

# Add deploy script to package.json
# Add this line to "scripts" section:
# "deploy": "vite build && gh-pages -d dist"

# Update vite.config.js base path:
# base: '/fusion-hci-tco/',

# Deploy
npm run deploy
```

Your app will be at: `https://YOUR-USERNAME.github.io/fusion-hci-tco/`

---

## 📤 Sharing with Your Team

After deployment, share the URL with your team:

**Example URLs:**
- Vercel: `https://fusion-hci-tco.vercel.app`
- Netlify: `https://fusion-hci-tco.netlify.app`
- GitHub Pages: `https://yourusername.github.io/fusion-hci-tco`

### How Team Members See Updates:

1. **You make changes** to `hci-ryo-tco-model.jsx` or `src/App.jsx`
2. **Commit and push** to GitHub:
   ```bash
   git add .
   git commit -m "Updated TCO calculations"
   git push
   ```
3. **Automatic deployment** happens (2-3 minutes)
4. **Team refreshes browser** - they see your updates!

No manual deployment needed after initial setup! 🎉

---

## 🔧 Making Updates

### Local Development Workflow:
```bash
# 1. Make your changes in src/App.jsx
# 2. Test locally
npm run dev

# 3. When satisfied, commit and push
git add .
git commit -m "Description of changes"
git push

# 4. Wait 2-3 minutes - changes are live!
```

### Build Locally (Optional):
```bash
# Create production build
npm run build

# Preview production build
npm run preview
```

---

## 📊 Monitoring Deployments

### Vercel:
- Dashboard: `https://vercel.com/dashboard`
- See deployment status, logs, and analytics
- Get deployment notifications via email

### Netlify:
- Dashboard: `https://app.netlify.com`
- View build logs and deployment history
- Configure custom domains

---

## 🎯 Custom Domain (Optional)

Both Vercel and Netlify support custom domains:

1. **Buy a domain** (e.g., `fusion-tco.yourcompany.com`)
2. **Add domain in platform settings**
3. **Update DNS records** as instructed
4. **SSL certificate** is automatically provisioned

---

## 🆘 Troubleshooting

### Build Fails:
```bash
# Check for errors locally first
npm run build

# Common fixes:
npm install  # Reinstall dependencies
rm -rf node_modules package-lock.json && npm install  # Clean install
```

### App Not Loading:
- Check browser console (F12) for errors
- Verify all files are committed and pushed
- Check deployment logs in Vercel/Netlify dashboard

### Updates Not Showing:
- Hard refresh browser: `Ctrl+Shift+R` (Windows) or `Cmd+Shift+R` (Mac)
- Check deployment status in platform dashboard
- Verify git push was successful

---

## 📝 Next Steps

1. ✅ Test locally: `npm run dev`
2. ✅ Push to GitHub
3. ✅ Deploy to Vercel (recommended)
4. ✅ Share URL with team
5. ✅ Make updates and push - auto-deploys!

**Need help?** Check the platform documentation:
- [Vercel Docs](https://vercel.com/docs)
- [Netlify Docs](https://docs.netlify.com)