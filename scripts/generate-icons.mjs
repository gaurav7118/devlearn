/**
 * Generate the app-icon PNGs into dist/ at build time.
 *
 * Why generated: the mark is simple geometry (white D + blue bar on
 * full-bleed #0b1020), and generating it keeps the repo free of
 * binary blobs that drift from the SVG source of truth
 * (public/devlearn-icon-v2.svg / icon-maskable-v2.svg, same shapes).
 * Node standard library only: scanline polygon fill with
 * supersampling, plus a minimal PNG encoder (zlib + CRC32).
 *
 * Runs as part of `npm run build` after `vite build`.
 * `node scripts/generate-icons.mjs --public` writes into public/
 * instead, for local dev servers that serve public/ directly.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, process.argv.includes("--public") ? "public" : "dist");

const BG = [11, 16, 32]; // #0b1020 brand background, edge to edge
const WHITE = [255, 255, 255];
const BLUE = [98, 168, 255]; // #62a8ff accent bar

// Glyph geometry in 512 space, identical to the SVG path data.
// Centre of the combined bar + D is (246.5, 256).
function cubic(p0, p1, p2, p3, steps = 40) {
  const points = [];
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    points.push([
      u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0],
      u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1],
    ]);
  }
  return points;
}

const BAR = [[112, 119], [146, 119], [146, 393], [112, 393]];
const D_OUTER = [
  [151, 143], [244, 143],
  ...cubic([244, 143], [329, 143], [381, 190], [381, 256]),
  ...cubic([381, 256], [381, 322], [329, 369], [244, 369]),
  [151, 369],
];
const D_COUNTER = [
  [234, 192],
  ...cubic([234, 192], [282, 192], [310, 214], [310, 256]),
  ...cubic([310, 256], [310, 298], [282, 320], [234, 320]),
  [211, 320], [211, 192],
];

/** Scanline-fill one polygon into an RGB pixel buffer. */
function fillPolygon(pixels, width, height, polygon, colour) {
  const ys = polygon.map(([, y]) => y);
  const yStart = Math.max(0, Math.floor(Math.min(...ys)));
  const yEnd = Math.min(height - 1, Math.ceil(Math.max(...ys)));
  for (let y = yStart; y <= yEnd; y += 1) {
    const scanY = y + 0.5;
    const crossings = [];
    for (let i = 0; i < polygon.length; i += 1) {
      const [x1, y1] = polygon[i];
      const [x2, y2] = polygon[(i + 1) % polygon.length];
      if ((y1 <= scanY && y2 > scanY) || (y2 <= scanY && y1 > scanY)) {
        crossings.push(x1 + ((scanY - y1) / (y2 - y1)) * (x2 - x1));
      }
    }
    crossings.sort((a, b) => a - b);
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      const xStart = Math.max(0, Math.round(crossings[i]));
      const xEnd = Math.min(width - 1, Math.round(crossings[i + 1]) - 1);
      for (let x = xStart; x <= xEnd; x += 1) {
        const offset = (y * width + x) * 3;
        pixels[offset] = colour[0];
        pixels[offset + 1] = colour[1];
        pixels[offset + 2] = colour[2];
      }
    }
  }
}

/** Render the mark centred at (cx, cy) with the given 512-space scale. */
function render(width, height, cx, cy, scale) {
  const supersample = width >= 512 ? 2 : 4;
  const w = width * supersample;
  const h = height * supersample;
  const pixels = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h; i += 1) pixels.set(BG, i * 3);
  const place = (polygon) =>
    polygon.map(([x, y]) => [
      (cx + (x - 246.5) * scale) * supersample,
      (cy + (y - 256) * scale) * supersample,
    ]);
  fillPolygon(pixels, w, h, place(BAR), BLUE);
  fillPolygon(pixels, w, h, place(D_OUTER), WHITE);
  fillPolygon(pixels, w, h, place(D_COUNTER), BG);
  // Box-downsample for antialiased edges.
  const out = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      for (let channel = 0; channel < 3; channel += 1) {
        let sum = 0;
        for (let dy = 0; dy < supersample; dy += 1) {
          for (let dx = 0; dx < supersample; dx += 1) {
            sum += pixels[((y * supersample + dy) * w + x * supersample + dx) * 3 + channel];
          }
        }
        out[(y * width + x) * 3 + channel] = Math.round(sum / (supersample * supersample));
      }
    }
  }
  return out;
}

// Minimal PNG encoder (8-bit RGB, no filtering tricks beyond None).
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}
function encodePng(width, height, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: RGB
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y += 1) {
    raw[y * (1 + width * 3)] = 0; // filter: None
    Buffer.from(pixels.buffer, y * width * 3, width * 3).copy(raw, y * (1 + width * 3) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function writeIcon(name, width, height, scale) {
  const pixels = render(width, height, width / 2, height / 2, scale);
  const png = encodePng(width, height, pixels);
  writeFileSync(join(outDir, name), png);
  console.log(`icons: ${name} ${width}x${height} (${png.length} bytes)`);
}

mkdirSync(outDir, { recursive: true });
// Standard/apple: glyph fills ~71% of the width, safe under the
// iOS squircle mask with no inner frame.
writeIcon("icon-180-v2.png", 180, 180, (1.35 * 180) / 512);
// Conventional iOS path referenced by index.html. It was missing in
// production (30 Dec 2026 verification: /apple-touch-icon-v2.png
// returned Page not found) because only icon-180-v2.png was emitted.
writeIcon("apple-touch-icon-v2.png", 180, 180, (1.35 * 180) / 512);
writeIcon("icon-192-v2.png", 192, 192, (1.35 * 192) / 512);
writeIcon("icon-512-v2.png", 512, 512, 1.35);
// Maskable: glyph inside the central 80%-diameter safe circle.
writeIcon("icon-maskable-192-v2.png", 192, 192, (1.02 * 192) / 512);
writeIcon("icon-maskable-512-v2.png", 512, 512, 1.02);
// Social preview: centred mark on the brand background (platforms
// render the title/description text beside it).
writeIcon("og-image-v2.png", 1200, 630, 0.92);
