# Karti PWA & Install Experience

## 1. What is Implemented
- **Manifest (`public/manifest.webmanifest`):**
  - `name: "Karti"`, `short_name: "Karti"`, `id: "/"`, `start_url: "/?source=pwa"`, `scope: "/"`
  - `display: "standalone"`, `display_override: ["standalone", "minimal-ui"]`, `orientation: "portrait"`
  - `theme_color: "#0D1117"`, `background_color: "#0D1117"`, `lang: "so"`
  - Icons: `192x192`, `512x512`, and `512x512` `maskable` generated from the Karti logo mark (`scripts/generate-icons.js`)
  - App shortcut: `"Ku dar Macaamil"` -> `/?add=1`
- **HTML Head (`app/+html.tsx`):**
  - `viewport-fit=cover`, `theme-color`, `apple-touch-icon` (`180x180`), `apple-mobile-web-app-capable`, `apple-mobile-web-app-title`, `apple-mobile-web-app-status-bar-style=black-translucent`
- **Service Worker (`public/sw.js`):**
  - Versioned cache (`karti-shell-v1`), cleans up old caches on activation
  - Caches app shell and same-origin static assets only
  - **Never caches or intercepts** `*.supabase.co`, `/rest/*`, `/auth/*`, or `/functions/*`
  - Shows a `"Nooc cusub ayaa diyaar ah / New version available"` refresh toast when a waiting SW update is detected
- **InstallPrompt (`src/components/InstallPrompt.tsx`):**
  - Android Chrome / Edge / Samsung / Desktop Chrome: captures `beforeinstallprompt`, shows `"Ku rakib Karti"` sheet on login and Dashboard, triggers native `event.prompt()` on tap
  - iOS Safari: detects iOS non-standalone and shows guided Share -> Add to Home Screen -> Add steps
  - In-app browsers (Facebook, Instagram, TikTok, WhatsApp): detects webview and shows `"Open in Chrome/Safari"` with a copy-link button
  - Dismissing hides for 7 days (`localStorage` key `karti_pwa_dismissed_at`); automatically hides when installed or in `standalone` mode

## 2. Honest Browser Limits
- Browsers **never** allow a website to silently install itself without a user tap.
- iOS Safari **never** fires `beforeinstallprompt` or shows an automatic native install dialog; the user must tap Share -> Add to Home Screen.
- The visual appearance of the native browser install dialog is controlled by Chrome/Edge/OS, not by Karti.
- A "WebView wrapper" is **not** needed: the installed PWA already runs standalone without browser bars, and real native Android/iOS builds come from **EAS Build** (`eas.json`).
- If you later want a **Google Play Store** listing for the PWA itself, use **Trusted Web Activity (TWA)** via [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) or [PWABuilder](https://www.pwabuilder.com/) — not built now per spec.
