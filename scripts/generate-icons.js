/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// Pure-JS PNG encoder with anti-aliased SDF rendering of the Karti logo mark
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function renderIcon(size, maskable = false, rounded = true) {
  const buf = Buffer.alloc(size * size * 4);
  const ink = [13, 17, 23]; // #0D1117
  const lime = [182, 242, 58]; // #B6F23A
  const scale = maskable ? 0.72 : 1.0;
  const offset = ((1 - scale) / 2) * 64;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Normalized 0..64 coordinate space
      const nx = ((x + 0.5) / size) * 64;
      const ny = ((y + 0.5) / size) * 64;

      // Rounded rect mask when not maskable
      let bgAlpha = 1;
      if (rounded && !maskable) {
        const r = 16;
        const cx = Math.max(r, Math.min(64 - r, nx));
        const cy = Math.max(r, Math.min(64 - r, ny));
        const d = Math.hypot(nx - cx, ny - cy) - r;
        bgAlpha = clamp01(0.5 - d * (size / 64));
      }

      // Map into K-mark space
      const kx = (nx - offset) / scale;
      const ky = (ny - offset) / scale;

      const d1 = distToSegment(kx, ky, 20, 14, 20, 50) - 3.0;
      const d2 = distToSegment(kx, ky, 20, 33, 40, 14) - 3.0;
      const d3 = distToSegment(kx, ky, 26, 31, 42, 50) - 3.0;
      const d4 = Math.hypot(kx - 46, ky - 18) - 4.0;
      const dMark = Math.min(d1, d2, d3, d4);
      const markAlpha = clamp01(0.5 - dMark * ((size * scale) / 64));

      const idx = (y * size + x) * 4;
      buf[idx] = Math.round(ink[0] * (1 - markAlpha) + lime[0] * markAlpha);
      buf[idx + 1] = Math.round(ink[1] * (1 - markAlpha) + lime[1] * markAlpha);
      buf[idx + 2] = Math.round(ink[2] * (1 - markAlpha) + lime[2] * markAlpha);
      buf[idx + 3] = Math.round(255 * bgAlpha);
    }
  }
  return encodePng(size, size, buf);
}

const root = path.resolve(__dirname, '..');
const pubIcons = path.join(root, 'public', 'icons');
const assets = path.join(root, 'assets');
fs.mkdirSync(pubIcons, { recursive: true });
fs.mkdirSync(assets, { recursive: true });

fs.writeFileSync(path.join(pubIcons, 'icon-192.png'), renderIcon(192, false, false));
fs.writeFileSync(path.join(pubIcons, 'icon-512.png'), renderIcon(512, false, false));
fs.writeFileSync(path.join(pubIcons, 'icon-512-maskable.png'), renderIcon(512, true, false));
fs.writeFileSync(path.join(pubIcons, 'apple-touch-icon.png'), renderIcon(180, false, false));

fs.writeFileSync(path.join(assets, 'icon.png'), renderIcon(1024, false, false));
fs.writeFileSync(path.join(assets, 'adaptive-icon.png'), renderIcon(1024, true, false));
fs.writeFileSync(path.join(assets, 'splash-icon.png'), renderIcon(512, false, true));
fs.writeFileSync(path.join(assets, 'favicon.png'), renderIcon(48, false, true));

console.log('[Karti Icons] Generated all PWA and native icon assets.');
