// Generate PWA icons (any-purpose + maskable) from inline SVG.
// Run: node scripts/gen-icons.mjs

import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, "..", "public", "icons");

// Hyperliquid-native palette: pure black bg + electric mint mark.
function svg(size, padded) {
  const inset = padded ? size * 0.18 : 0; // safe area for maskable
  const inner = size - inset * 2;
  const cx = size / 2;
  const cy = size / 2;
  const r = inner * 0.32;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="mint" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#5cffc1"/>
      <stop offset="50%" stop-color="#00ffa3"/>
      <stop offset="100%" stop-color="#00cc82"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#00ffa3" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#00ffa3" stop-opacity="0"/>
    </radialGradient>
    <filter id="blur"><feGaussianBlur stdDeviation="${size * 0.05}"/></filter>
  </defs>
  <!-- Pure black background -->
  <rect width="${size}" height="${size}" fill="#050505"/>
  <!-- Mint glow -->
  <circle cx="${cx}" cy="${cy}" r="${inner * 0.45}" fill="url(#glow)" filter="url(#blur)"/>
  <!-- Triangle (▲) — minimal terminal mark -->
  <polygon
    points="${cx},${cy - r} ${cx + r * 0.92},${cy + r * 0.72} ${cx - r * 0.92},${cy + r * 0.72}"
    fill="url(#mint)"
  />
  <!-- Inner highlight -->
  <polygon
    points="${cx},${cy - r} ${cx + r * 0.45},${cy + r * 0.1} ${cx},${cy + r * 0.3}"
    fill="#5cffc1"
    opacity="0.4"
  />
</svg>`;
}

const sizes = [
  { name: "icon-192.png", size: 192, padded: false },
  { name: "icon-512.png", size: 512, padded: false },
  { name: "icon-192-maskable.png", size: 192, padded: true },
  { name: "icon-512-maskable.png", size: 512, padded: true },
  { name: "apple-touch-icon.png", size: 180, padded: false },
  { name: "favicon-32.png", size: 32, padded: false },
  { name: "favicon-16.png", size: 16, padded: false },
];

await mkdir(OUT, { recursive: true });

for (const { name, size, padded } of sizes) {
  const buf = Buffer.from(svg(size, padded));
  await sharp(buf).png().toFile(join(OUT, name));
  console.log(`✓ ${name} (${size}x${size})`);
}

console.log("Done.");
