/* eslint-disable no-console */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright-core';

const distDir = path.resolve('dist');
const qaDir = path.resolve('docs', 'qa');
fs.mkdirSync(qaDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let filePath = path.join(distDir, urlPath === '/' ? 'index.html' : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

const chromeCandidates = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];
const executablePath = chromeCandidates.find((p) => fs.existsSync(p));
if (!executablePath) {
  console.error('No Chrome/Edge executable found for Playwright.');
  process.exit(1);
}

await new Promise((resolve) => server.listen(4173, '127.0.0.1', resolve));
const baseUrl = 'http://127.0.0.1:4173';

// Verify PWA assets
const manifestRes = await fetch(`${baseUrl}/manifest.webmanifest`);
console.log('Manifest status:', manifestRes.status, manifestRes.headers.get('content-type'));
const swRes = await fetch(`${baseUrl}/sw.js`);
console.log('SW status:', swRes.status, swRes.headers.get('content-type'));

const browser = await chromium.launch({ executablePath, headless: true });

const routes = [
  { name: 'dev-kit', path: '/dev/kit' },
  { name: 'login', path: '/login' },
  { name: 'register', path: '/register' },
  { name: 'forgot-password', path: '/forgot-password' },
];

const viewports = [
  { label: '390x844', width: 390, height: 844 },
  { label: '1440x900', width: 1440, height: 900 },
];

let totalErrors = 0;

for (const vp of viewports) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  for (const r of routes) {
    await page.goto(`${baseUrl}${r.path}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900); // wait for animated splash to exit
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    const outPath = path.join(qaDir, `${r.name}-${vp.label}.png`);
    await page.screenshot({ path: outPath, fullPage: false });
    console.log(`[${vp.label}] ${r.path} -> overflow=${overflow} saved=${path.basename(outPath)}`);
    if (overflow) totalErrors++;
  }

  console.log(`[${vp.label}] consoleErrors=${consoleErrors.length} pageErrors=${pageErrors.length}`);
  if (consoleErrors.length) console.log('  consoleErrors:', consoleErrors);
  if (pageErrors.length) console.log('  pageErrors:', pageErrors);
  totalErrors += consoleErrors.length + pageErrors.length;
  await context.close();
}

await browser.close();
server.close();

if (totalErrors > 0) {
  console.error(`QA failed with ${totalErrors} error(s).`);
  process.exit(1);
}
console.log('Playwright QA passed with 0 errors and 0 horizontal overflow.');
