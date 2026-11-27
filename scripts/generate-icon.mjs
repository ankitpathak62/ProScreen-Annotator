import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter none
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function renderIconRgba(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.44;
  const corner = size * 0.22;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Rounded square SDF
      const qx = Math.abs(x - cx) - (radius - corner);
      const qy = Math.abs(y - cy) - (radius - corner);
      const sdf =
        Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
        Math.min(Math.max(qx, qy), 0) -
        corner;

      if (sdf > 1.2) {
        buf[idx + 3] = 0;
        continue;
      }

      const edgeAlpha = sdf > 0 ? Math.max(0, 1 - sdf / 1.2) : 1;
      // Dark obsidian gradient base
      const gradT = (x + y) / (size * 2);
      let r = 12 + gradT * 10;
      let g = 15 + gradT * 12;
      let b = 26 + gradT * 18;

      // Subtle border glow
      if (sdf > -size * 0.025) {
        r += 40;
        g += 110;
        b += 160;
      }

      // Neon wave / pen stroke from bottom-left to top-right
      const p1x = size * 0.24;
      const p1y = size * 0.7;
      const p2x = size * 0.45;
      const p2y = size * 0.44;
      const p3x = size * 0.6;
      const p3y = size * 0.56;
      const p4x = size * 0.76;
      const p4y = size * 0.28;

      const d1 = distToSeg(x, y, p1x, p1y, p2x, p2y);
      const d2 = distToSeg(x, y, p2x, p2y, p3x, p3y);
      const d3 = distToSeg(x, y, p3x, p3y, p4x, p4y);
      const d = Math.min(d1, d2, d3);

      const strokeW = size * 0.055;
      const glowW = size * 0.19;
      const tColor = Math.max(0, Math.min(1, (x - p1x) / (p4x - p1x)));
      // Magenta (#FF2CF1) -> Cyan (#00F5FF)
      const nr = 255 * (1 - tColor) + 0 * tColor;
      const ng = 44 * (1 - tColor) + 245 * tColor;
      const nb = 241 * (1 - tColor) + 255 * tColor;

      if (d < glowW) {
        const glow = Math.pow(1 - d / glowW, 2.2) * 0.85;
        r = r * (1 - glow) + nr * glow;
        g = g * (1 - glow) + ng * glow;
        b = b * (1 - glow) + nb * glow;
      }
      if (d < strokeW) {
        const core = 1 - d / strokeW;
        r = r * (1 - core) + (nr * 0.35 + 255 * 0.65) * core;
        g = g * (1 - core) + (ng * 0.35 + 255 * 0.65) * core;
        b = b * (1 - core) + (nb * 0.35 + 255 * 0.65) * core;
      }

      buf[idx] = Math.max(0, Math.min(255, Math.round(r)));
      buf[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      buf[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      buf[idx + 3] = Math.round(edgeAlpha * 255);
    }
  }
  return buf;
}

function buildIcoFromPngs(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // icon type
  header.writeUInt16LE(entries.length, 4);

  const dirEntries = [];
  let offset = 6 + entries.length * 16;

  for (const { size, png } of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0;
    dir[3] = 0;
    dir.writeUInt16LE(1, 4); // planes
    dir.writeUInt16LE(32, 6); // bpp
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirEntries.push(dir);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.png)]);
}

const outDir = path.resolve('build');
fs.mkdirSync(outDir, { recursive: true });

const sizes = [16, 32, 48, 256];
const pngEntries = sizes.map((s) => ({
  size: s,
  png: encodePng(s, s, renderIconRgba(s)),
}));

fs.writeFileSync(path.join(outDir, 'icon.png'), pngEntries[pngEntries.length - 1].png);
fs.writeFileSync(path.join(outDir, 'icon.ico'), buildIcoFromPngs(pngEntries));
console.log('Generated build/icon.png and build/icon.ico');
