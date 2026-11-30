import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

const GLOBAL_CSS = `
  html, body {
    -webkit-text-size-adjust: 100%;
    overscroll-behavior-y: contain;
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
`;

const PWA_CAPTURE_JS = `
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
`;

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="so">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
        />
        <meta name="theme-color" content="#0D1117" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Karti" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
        <title>Karti</title>
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: GLOBAL_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: PWA_CAPTURE_JS }} />
      </head>
      <body style={{ backgroundColor: '#F3F4F6' }}>{children}</body>
    </html>
  );
}
