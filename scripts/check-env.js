/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');

// Load .env.local if present (for local builds)
const envLocalPath = path.resolve(__dirname, '..', '.env.local');
if (fs.existsSync(envLocalPath)) {
  const lines = fs.readFileSync(envLocalPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

const required = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'];
const missing = required.filter((k) => !process.env[k] || String(process.env[k]).includes('<'));

if (missing.length > 0) {
  console.error('\n[Karti Build Error] Missing required environment variable(s):');
  for (const k of missing) {
    console.error(`  - ${k}`);
  }
  console.error('\nSet them in .env.local (local) or your hosting provider (Railway/Vercel/EAS).\n');
  process.exit(1);
}

console.log('[Karti Env Check] All required EXPO_PUBLIC_* variables are set.');
