import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const RES_DIR = path.resolve(process.argv[2] || 'android/app/src/main/res');

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ -1) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function encodePNG(size, rgba) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function sdSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

function sdShackle(px, py) {
  const dLeft = sdSegment(px, py, 188, 228, 188, 168);
  const dRight = sdSegment(px, py, 324, 228, 324, 168);
  const dArc =
    py <= 168
      ? Math.abs(Math.hypot(px - 256, py - 168) - 68)
      : Math.min(Math.hypot(px - 188, py - 168), Math.hypot(px - 324, py - 168));
  return Math.min(dLeft, dRight, dArc) - 17;
}

function sdTriangle(px, py, x1, y1, x2, y2, x3, y3) {
  const e0x = x2 - x1;
  const e0y = y2 - y1;
  const e1x = x3 - x2;
  const e1y = y3 - y2;
  const e2x = x1 - x3;
  const e2y = y1 - y3;
  const v0x = px - x1;
  const v0y = py - y1;
  const v1x = px - x2;
  const v1y = py - y2;
  const v2x = px - x3;
  const v2y = py - y3;
  const d = Math.min(
    sdSegment(px, py, x1, y1, x2, y2),
    sdSegment(px, py, x2, y2, x3, y3),
    sdSegment(px, py, x3, y3, x1, y1)
  );
  const c0 = e0x * v0y - e0y * v0x;
  const c1 = e1x * v1y - e1y * v1x;
  const c2 = e2x * v2y - e2y * v2x;
  const inside = (c0 >= 0 && c1 >= 0 && c2 >= 0) || (c0 <= 0 && c1 <= 0 && c2 <= 0);
  return inside ? -d : d;
}

function blend(dst, col, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    dst[0] * (1 - a) + col[0] * a,
    dst[1] * (1 - a) + col[1] * a,
    dst[2] * (1 - a) + col[2] * a,
    dst[3] * (1 - a) + col[3] * a,
  ];
}

// variant: 'square' | 'round' | 'foreground'
function sample(x, y, variant) {
  let col = [0, 0, 0, 255];
  let px = x;
  let py = y;

  if (variant === 'foreground') {
    // Transparent canvas with padlock centered comfortably inside Android adaptive icon 66dp/108dp safe zone
    col = [0, 0, 0, 0];
    const scale = 0.62;
    px = (x - 256) / scale + 256;
    py = (y - 256) / scale + 256;
  } else if (variant === 'round') {
    const dCircle = Math.hypot(x - 256, y - 256) - 246;
    if (dCircle > 1.2) return [0, 0, 0, 0];
    const aBg = Math.max(0, Math.min(1, 0.5 - dCircle));
    col = [0, 0, 0, Math.round(255 * aBg)];
    const dRing = Math.abs(Math.hypot(x - 256, y - 256) - 228) - 3;
    if (dRing < 1.2) {
      const a = Math.max(0, Math.min(1, 0.5 - dRing)) * 0.28;
      col = blend(col, [34, 211, 238, 255], a);
    }
    const scale = 0.86;
    px = (x - 256) / scale + 256;
    py = (y - 256) / scale + 256;
  } else {
    // Rounded-square launcher icon
    const dBg = sdRoundRect(x, y, 256, 256, 256, 256, 112);
    if (dBg > 1.2) return [0, 0, 0, 0];
    const aBg = Math.max(0, Math.min(1, 0.5 - dBg));
    col = [0, 0, 0, Math.round(255 * aBg)];
    const dRing = Math.abs(sdRoundRect(x, y, 256, 256, 238, 238, 96)) - 3;
    if (dRing < 1.2) {
      const a = Math.max(0, Math.min(1, 0.5 - dRing)) * 0.24;
      col = blend(col, [34, 211, 238, 255], a);
    }
  }

  // White padlock shackle (#F8FAFC)
  const dSh = sdShackle(px, py);
  if (dSh < 1.2) {
    col = blend(col, [248, 250, 252, 255], 0.5 - dSh);
  }

  // Electric-cyan geometric lock body (#22D3EE)
  const dBody = sdRoundRect(px, py, 256, 315, 122, 97, 40);
  if (dBody < 1.2) {
    col = blend(col, [34, 211, 238, 255], 0.5 - dBody);
  }

  // Pure black play triangle inside lock body
  const dTri = sdTriangle(px, py, 222, 262, 320, 315, 222, 368) - 8;
  if (dTri < 1.2) {
    col = blend(col, [0, 0, 0, 255], 0.5 - dTri);
  }

  return col;
}

function renderIcon(size, variant, outPath) {
  const buf = Buffer.alloc(size * size * 4);
  const ss = size <= 96 ? 3 : 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const ux = ((x + (sx + 0.5) / ss) / size) * 512;
          const uy = ((y + (sy + 0.5) / ss) / size) * 512;
          const c = sample(ux, uy, variant);
          r += c[0];
          g += c[1];
          b += c[2];
          a += c[3];
        }
      }
      const n = ss * ss;
      const idx = (y * size + x) * 4;
      buf[idx] = Math.round(r / n);
      buf[idx + 1] = Math.round(g / n);
      buf[idx + 2] = Math.round(b / n);
      buf[idx + 3] = Math.round(a / n);
    }
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, encodePNG(size, buf));
}

function ensureRemoved(filePath) {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    console.log(`Removed stale icon resource: ${filePath}`);
  }
}

const densities = [
  { folder: 'mipmap-mdpi', launcher: 48, foreground: 108 },
  { folder: 'mipmap-hdpi', launcher: 72, foreground: 162 },
  { folder: 'mipmap-xhdpi', launcher: 96, foreground: 216 },
  { folder: 'mipmap-xxhdpi', launcher: 144, foreground: 324 },
  { folder: 'mipmap-xxxhdpi', launcher: 192, foreground: 432 },
];

for (const d of densities) {
  const dir = path.join(RES_DIR, d.folder);
  renderIcon(d.launcher, 'square', path.join(dir, 'ic_launcher.png'));
  renderIcon(d.launcher, 'round', path.join(dir, 'ic_launcher_round.png'));
  renderIcon(d.foreground, 'foreground', path.join(dir, 'ic_launcher_foreground.png'));
  // Remove any .webp leftovers from templates so AAPT2 never sees duplicate ic_launcher resources
  ensureRemoved(path.join(dir, 'ic_launcher.webp'));
  ensureRemoved(path.join(dir, 'ic_launcher_round.webp'));
  ensureRemoved(path.join(dir, 'ic_launcher_foreground.webp'));
}

// Remove default Capacitor vector launcher drawables that conflict with or override our custom icon
const staleDrawables = [
  path.join(RES_DIR, 'drawable', 'ic_launcher_background.xml'),
  path.join(RES_DIR, 'drawable', 'ic_launcher_foreground.xml'),
  path.join(RES_DIR, 'drawable-v24', 'ic_launcher_background.xml'),
  path.join(RES_DIR, 'drawable-v24', 'ic_launcher_foreground.xml'),
];
for (const file of staleDrawables) {
  ensureRemoved(file);
}

// Configure pure #000000 adaptive icon background without duplicating color definitions
const valuesDir = path.join(RES_DIR, 'values');
fs.mkdirSync(valuesDir, { recursive: true });
const colorsXmlPath = path.join(valuesDir, 'colors.xml');
const bgXmlPath = path.join(valuesDir, 'ic_launcher_background.xml');

if (fs.existsSync(colorsXmlPath) && fs.readFileSync(colorsXmlPath, 'utf8').includes('name="ic_launcher_background"')) {
  const updated = fs
    .readFileSync(colorsXmlPath, 'utf8')
    .replace(
      /<color\s+name="ic_launcher_background">[^<]*<\/color>/,
      '<color name="ic_launcher_background">#000000</color>'
    );
  fs.writeFileSync(colorsXmlPath, updated);
  ensureRemoved(bgXmlPath);
} else {
  fs.writeFileSync(
    bgXmlPath,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#000000</color>\n</resources>\n`
  );
}

// Write adaptive launcher icon XML for Android 8.0+ (API 26+)
const anyDpiDir = path.join(RES_DIR, 'mipmap-anydpi-v26');
fs.mkdirSync(anyDpiDir, { recursive: true });
const adaptiveIconXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`;
fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher.xml'), adaptiveIconXml);
fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher_round.xml'), adaptiveIconXml);

// Ensure Android app display name is CineLock
const stringsXmlPath = path.join(valuesDir, 'strings.xml');
if (fs.existsSync(stringsXmlPath)) {
  const strings = fs
    .readFileSync(stringsXmlPath, 'utf8')
    .replace(/<string\s+name="app_name">[^<]*<\/string>/, '<string name="app_name">CineLock</string>')
    .replace(
      /<string\s+name="title_activity_main">[^<]*<\/string>/,
      '<string name="title_activity_main">CineLock</string>'
    );
  fs.writeFileSync(stringsXmlPath, strings);
}

console.log(`Applied custom CineLock Android launcher icons to ${RES_DIR}`);
