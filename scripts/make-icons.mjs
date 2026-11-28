// Generates simple PNG app icons (a white microphone on the brand green) with no dependencies.
// Run: node scripts/make-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BRAND = [15, 92, 77];
const WHITE = [255, 255, 255];

function crc32(buf) {
  let c;
  const table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x + 0.5, y + 0.5);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
      raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Microphone in a 512 unit box, scaled. `pad` shrinks the glyph for maskable icons.
function micPixel(size, { rounded, pad }) {
  const s = size / 512;
  const k = 1 - pad; // glyph scale
  const cx = 256;
  const cy = 256;
  const inside = (x, y) => {
    // map to 512 box around the centre, scaled by k
    const X = (x / s - cx) / k + cx;
    const Y = (y / s - cy) / k + cy;
    // capsule: x 206..306, y 96..296, radius 50
    const capX = Math.min(Math.max(X, 256), 256);
    const capY = Math.min(Math.max(Y, 146), 246);
    if (Math.hypot(X - capX, Y - capY) <= 50) return true;
    // arc: radius 100 centred (256,246), stroke 28, lower half
    const d = Math.hypot(X - 256, Y - 246);
    if (Y >= 246 && Math.abs(d - 100) <= 14) return true;
    // stem
    if (Math.abs(X - 256) <= 14 && Y >= 346 && Y <= 406) return true;
    // base
    if (Math.abs(Y - 406) <= 14 && X >= 196 && X <= 316) return true;
    return false;
  };
  return (x, y) => {
    if (rounded) {
      const r = 96 * s;
      const qx = Math.max(Math.abs(x - size / 2) - (size / 2 - r), 0);
      const qy = Math.max(Math.abs(y - size / 2) - (size / 2 - r), 0);
      if (Math.hypot(qx, qy) > r) return [0, 0, 0, 0];
    }
    return [...(inside(x, y) ? WHITE : BRAND), 255];
  };
}

mkdirSync('public', { recursive: true });
for (const size of [192, 512]) {
  writeFileSync(`public/icon-${size}.png`, png(size, micPixel(size, { rounded: true, pad: 0 })));
}
writeFileSync('public/icon-maskable-512.png', png(512, micPixel(512, { rounded: false, pad: 0.25 })));
writeFileSync('public/apple-touch-icon.png', png(180, micPixel(180, { rounded: false, pad: 0.1 })));
console.log('icons written to public/');
