/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');

const htmlPath = path.resolve(__dirname, '..', 'dist', 'index.html');
if (!fs.existsSync(htmlPath)) {
  console.error('[patch-html] dist/index.html not found');
  process.exit(1);
}

let html = fs.readFileSync(htmlPath, 'utf8');

// 1. Replace viewport meta to prevent mobile auto-zoom on input focus
html = html.replace(
  /<meta name="viewport"[^>]*>/i,
  '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />',
);

// 2. Set lang="so"
html = html.replace(/<html lang="[^"]*">/i, '<html lang="so">');

// 3. Inject PWA meta tags, manifest, input outline fix, and SW + beforeinstallprompt capture
const INJECT = `
    <meta name="theme-color" content="#0D1117" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="Karti" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
    <style id="karti-ui-polish">
      html, body {
        -webkit-text-size-adjust: 100%;
        overscroll-behavior-y: contain;
        background-color: #F3F4F6;
      }
      input, textarea, select {
        outline: none !important;
        box-shadow: none !important;
        -webkit-tap-highlight-color: transparent;
      }
      input:focus, textarea:focus, select:focus,
      input:focus-visible, textarea:focus-visible, select:focus-visible {
        outline: none !important;
        box-shadow: none !important;
      }
    </style>
    <script id="karti-pwa-boot">
      window.__kartiInstallPrompt = null;
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', function() {
          navigator.serviceWorker.register('/sw.js').catch(function() {});
        });
      }
      window.addEventListener('beforeinstallprompt', function(e) {
        e.preventDefault();
        window.__kartiInstallPrompt = e;
        window.dispatchEvent(new Event('karti-install-ready'));
      });
      window.addEventListener('appinstalled', function() {
        window.__kartiInstallPrompt = null;
      });
    </script>`;

if (!html.includes('karti-pwa-boot')) {
  html = html.replace('</head>', `${INJECT}\n  </head>`);
}

fs.writeFileSync(htmlPath, html, 'utf8');
console.log('[patch-html] Patched dist/index.html with PWA manifest, SW boot, and input polish.');
