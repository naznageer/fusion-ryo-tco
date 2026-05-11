# Fusion HCI vs Build-Your-Own TCO Calculator

A comprehensive 5-year Total Cost of Ownership comparison tool for IBM Fusion HCI vs Build-Your-Own infrastructure solutions.

## Features

- **Interactive Cost Modeling**: Adjust hardware, software, operations, and risk parameters
- **NPV-Adjusted Calculations**: Present value analysis with configurable discount rates
- **Visual Analytics**: Cost breakdowns, cumulative spend charts, and value driver analysis
- **Comprehensive TCO**: Includes CAPEX, OPEX, labor, facilities, downtime risk, and time-to-value

## Quick Start

### Local Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

The app will be available at `http://localhost:5173`

### Build for Production

```bash
# Create production build
npm run build

# Preview production build locally
npm run preview
```

## Deployment Options

### Option 1: Vercel (Recommended - Easiest)

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com)
3. Click "New Project" and import your GitHub repository
4. Vercel will auto-detect Vite and deploy
5. Get instant URL + automatic deployments on every push

### Option 2: Netlify

1. Push your code to GitHub
2. Go to [netlify.com](https://netlify.com)
3. Click "Add new site" → "Import an existing project"
4. Connect your GitHub repository
5. Build command: `npm run build`
6. Publish directory: `dist`

### Option 3: GitHub Pages

```bash
# Install gh-pages
npm install --save-dev gh-pages

# Add to package.json scripts:
# "deploy": "vite build && gh-pages -d dist"

# Deploy
npm run deploy
```

## Sharing with Your Team

After deployment, you'll get a URL like:
- Vercel: `https://your-app.vercel.app`
- Netlify: `https://your-app.netlify.app`
- GitHub Pages: `https://yourusername.github.io/repo-name`

Share this URL with your team. Any updates you push will automatically deploy!

## Project Structure

```
Fusion-HCI-TCO/
├── src/
│   ├── App.jsx          # Main TCO calculator component
│   └── main.jsx         # React entry point
├── index.html           # HTML template
├── package.json         # Dependencies
├── vite.config.js       # Vite configuration
└── README.md           # This file
```

## Technology Stack

- **React 18**: UI framework
- **Vite**: Build tool and dev server
- **Vanilla CSS**: Styling (embedded in component)

## License

Internal IBM tool for sales enablement.