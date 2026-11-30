#!/usr/bin/env node
/**
 * Process the authoritative Highwater Capital original logo into web variants.
 *
 * Usage:
 *   node scripts/brand/process-highwater-logo.mjs
 *
 * Expects:
 *   public/brand/highwater/highwater-capital-original.png
 *
 * Pipeline (no SVG / AI redraw):
 * 1. Edge flood-fill of wall / paper mockup.
 * 2. Peel residual wall islands and edge halos.
 * 3. Remap baked wall-shadows to translucent dark navy so the mark
 *    composites cleanly on ivory, white, and navy.
 * Preserves navy H, metallic gold wave, lettering, proportions.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "../..");
const outDir = path.join(root, "public/brand/highwater");
const evidenceDir = path.join(
  root,
  "docs/brand/evidence/preprod-remediation-2026-11-30",
);
const original = path.join(outDir, "highwater-capital-original.png");

if (!fs.existsSync(original)) {
  console.error(
    "MISSING: public/brand/highwater/highwater-capital-original.png",
  );
  process.exit(1);
}

const { data, info } = await sharp(original)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const w = info.width;
const h = info.height;
const ch = info.channels;
const N = w * h;
const idx = (x, y) => y * w + x;
const rgbAt = (i) => [data[i * ch], data[i * ch + 1], data[i * ch + 2]];
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const sat = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b);

function isCoreNavy(r, g, b) {
  const L = lum(r, g, b);
  if (L < 92) return true;
  return L < 115 && b + 8 >= r && Math.abs(r - g) < 26 && sat(r, g, b) < 45;
}

function isCoreGold(r, g, b) {
  const L = lum(r, g, b);
  if (r < 105 || g < 75) return false;
  // Warm metallic / bronze (includes CAPITAL + wave + highlights)
  if (r - b < 28) return false;
  if (r + g <= b * 2.0) return false;
  if (sat(r, g, b) < 22) return false;
  // Reject light wall
  if (L > 200 && sat(r, g, b) < 36) return false;
  if (L > 175 && sat(r, g, b) < 26) return false;
  return L < 225;
}

function isCoreLogo(r, g, b) {
  return isCoreNavy(r, g, b) || isCoreGold(r, g, b);
}

function isWall(r, g, b) {
  if (isCoreLogo(r, g, b)) return false;
  const L = lum(r, g, b);
  const s = sat(r, g, b);
  if (L > 155 && s < 50 && Math.abs(r - g) < 42 && r >= b - 10) return true;
  if (L > 135 && s < 28 && r >= b - 8) return true;
  return false;
}

function isBakedShadow(r, g, b) {
  if (isCoreLogo(r, g, b)) return false;
  const L = lum(r, g, b);
  const s = sat(r, g, b);
  // Darkened wall under the mark — not bright wall, not vivid gold
  return L >= 40 && L <= 160 && s < 48 && r >= b - 14;
}

// --- 1) Edge flood-fill ---
const bg = new Uint8Array(N);
const fq = [];
function pushBg(x, y) {
  const i = idx(x, y);
  if (bg[i]) return;
  const [r, g, b] = rgbAt(i);
  if (!isWall(r, g, b)) return;
  bg[i] = 1;
  fq.push(i);
}
for (let x = 0; x < w; x++) {
  pushBg(x, 0);
  pushBg(x, h - 1);
}
for (let y = 0; y < h; y++) {
  pushBg(0, y);
  pushBg(w - 1, y);
}
for (let qi = 0; qi < fq.length; qi++) {
  const i = fq[qi];
  const x = i % w;
  const y = (i / w) | 0;
  if (x > 0) pushBg(x - 1, y);
  if (x < w - 1) pushBg(x + 1, y);
  if (y > 0) pushBg(x, y - 1);
  if (y < h - 1) pushBg(x, y + 1);
}

const out = Buffer.alloc(N * 4);
const WALL_REF = 208;
let coreKept = 0;
let shadowMapped = 0;
let cleared = 0;

for (let i = 0; i < N; i++) {
  const o = i * 4;
  const s = i * ch;
  const r = data[s];
  const g = data[s + 1];
  const b = data[s + 2];
  if (bg[i]) {
    out[o] = r;
    out[o + 1] = g;
    out[o + 2] = b;
    out[o + 3] = 0;
    cleared++;
    continue;
  }
  if (isCoreLogo(r, g, b)) {
    out[o] = r;
    out[o + 1] = g;
    out[o + 2] = b;
    out[o + 3] = 255;
    coreKept++;
    continue;
  }
  if (isWall(r, g, b)) {
    out[o] = r;
    out[o + 1] = g;
    out[o + 2] = b;
    out[o + 3] = 0;
    cleared++;
    continue;
  }
  if (isBakedShadow(r, g, b)) {
    const L = lum(r, g, b);
    const strength = Math.max(0, Math.min(1, (WALL_REF - L) / 95));
    if (strength < 0.1) {
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = 0;
      cleared++;
      continue;
    }
    out[o] = 8;
    out[o + 1] = 18;
    out[o + 2] = 36;
    out[o + 3] = Math.round(24 + strength * 150);
    shadowMapped++;
    continue;
  }
  // Unknown mid-tone: keep only if near core, else clear
  out[o] = r;
  out[o + 1] = g;
  out[o + 2] = b;
  out[o + 3] = 0;
  cleared++;
}

function neighborsTransparent(x, y, radius = 1) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) return true;
      if (out[idx(nx, ny) * 4 + 3] === 0) return true;
    }
  }
  return false;
}

function nearCore(x, y, radius = 2) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const o = idx(nx, ny) * 4;
      if (out[o + 3] < 250) continue;
      if (isCoreLogo(out[o], out[o + 1], out[o + 2])) return true;
    }
  }
  return false;
}

// --- 2) Peel bright halo / wall residue; keep remapped shadows only near core ---
for (let pass = 0; pass < 4; pass++) {
  const clearList = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = idx(x, y);
      const o = i * 4;
      if (out[o + 3] === 0) continue;
      const r = out[o];
      const g = out[o + 1];
      const b = out[o + 2];
      if (isCoreLogo(r, g, b)) continue;
      // Remapped dark shadows must hug core ink (avoids rectangular haze plate)
      if (r <= 20 && g <= 30 && b <= 50) {
        if (!nearCore(x, y, 3)) clearList.push(i);
        continue;
      }
      if (!neighborsTransparent(x, y, pass < 2 ? 1 : 2)) continue;
      if (lum(r, g, b) > 130 && sat(r, g, b) < 45) clearList.push(i);
    }
  }
  for (const i of clearList) out[i * 4 + 3] = 0;
}

// --- 3) Drop orphan components without core ink ---
{
  const seen = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (seen[i] || out[i * 4 + 3] === 0) {
      seen[i] = 1;
      continue;
    }
    const stack = [i];
    const comp = [];
    seen[i] = 1;
    let hasCore = false;
    while (stack.length) {
      const ci = stack.pop();
      comp.push(ci);
      const r = out[ci * 4];
      const g = out[ci * 4 + 1];
      const b = out[ci * 4 + 2];
      if (isCoreLogo(r, g, b)) hasCore = true;
      const x = ci % w;
      const y = (ci / w) | 0;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const ni = idx(nx, ny);
        if (seen[ni]) continue;
        if (out[ni * 4 + 3] === 0) {
          seen[ni] = 1;
          continue;
        }
        seen[ni] = 1;
        stack.push(ni);
      }
    }
    if (!hasCore) {
      for (const ci of comp) out[ci * 4 + 3] = 0;
    }
  }
}

let minX = w;
let minY = h;
let maxX = 0;
let maxY = 0;
let opaque = 0;
let fringe = 0;
let brightWall = 0;
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const o = idx(x, y) * 4;
    const a = out[o + 3];
    if (a > 0) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      if (lum(out[o], out[o + 1], out[o + 2]) > 155 && sat(out[o], out[o + 1], out[o + 2]) < 40) {
        brightWall++;
      }
    }
    if (a >= 250) opaque++;
    else if (a > 0) fringe++;
  }
}
const pad = 16;
minX = Math.max(0, minX - pad);
minY = Math.max(0, minY - pad);
maxX = Math.min(w - 1, maxX + pad);
maxY = Math.min(h - 1, maxY + pad);

console.log({
  coreKept,
  shadowMapped,
  cleared,
  opaque,
  fringe,
  brightWall,
  fringe_pct: ((100 * fringe) / Math.max(1, opaque + fringe)).toFixed(2),
});

await sharp(out, { raw: { width: w, height: h, channels: 4 } })
  .extract({
    left: minX,
    top: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  })
  .png()
  .toFile(path.join(outDir, "logo-full.png"));

const fullPath = path.join(outDir, "logo-full.png");
const fullMeta = await sharp(fullPath).metadata();
console.log("logo-full", fullMeta.width, "x", fullMeta.height);

const monoHeight = Math.min(
  fullMeta.height,
  Math.round(fullMeta.height * 0.52),
);
const monoBuf = await sharp(fullPath)
  .extract({ left: 0, top: 0, width: fullMeta.width, height: monoHeight })
  .png()
  .toBuffer();
try {
  await sharp(monoBuf)
    .trim({ threshold: 10 })
    .png()
    .toFile(path.join(outDir, "logo-monogram.png"));
} catch {
  await sharp(monoBuf).png().toFile(path.join(outDir, "logo-monogram.png"));
}

for (const v of [
  { name: "logo-nav.png", width: 280 },
  { name: "logo-nav-mobile.png", width: 176 },
  { name: "logo-footer.png", width: 240 },
  { name: "logo-stacked.png", width: 400 },
  { name: "logo-og.png", width: 1200 },
]) {
  await sharp(fullPath)
    .resize({
      width: v.width,
      fit: "inside",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(path.join(outDir, v.name));
  console.log("wrote", v.name);
}

for (const v of [
  { name: "favicon-32.png", width: 32 },
  { name: "favicon-48.png", width: 48 },
  { name: "favicon-180.png", width: 180 },
]) {
  await sharp(path.join(outDir, "logo-monogram.png"))
    .resize({
      width: v.width,
      height: v.width,
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9 })
    .toFile(path.join(outDir, v.name));
  console.log("wrote", v.name);
}

fs.mkdirSync(evidenceDir, { recursive: true });
const navPath = path.join(outDir, "logo-nav.png");
const navMeta = await sharp(navPath).metadata();
const padBox = 48;
const boxW = (navMeta.width ?? 280) + padBox * 2;
const boxH = (navMeta.height ?? 120) + padBox * 2;

async function compositeOn(bgRgb, name) {
  const base = await sharp({
    create: {
      width: boxW,
      height: boxH,
      channels: 3,
      background: bgRgb,
    },
  })
    .png()
    .toBuffer();
  await sharp(base)
    .composite([{ input: navPath, left: padBox, top: padBox }])
    .png()
    .toFile(path.join(evidenceDir, name));
  console.log("evidence", name);
}

await compositeOn({ r: 245, g: 240, b: 230 }, "logo-on-ivory.png");
await compositeOn({ r: 255, g: 255, b: 255 }, "logo-on-white.png");
await compositeOn({ r: 11, g: 29, b: 51 }, "logo-on-navy.png");

const beforeNav = path.join(
  root,
  "docs/brand/evidence/preprod-acceptance-2026-11-29/logo-nav.png",
);
if (fs.existsSync(beforeNav)) {
  const before = await sharp(beforeNav)
    .resize({ width: 280, fit: "inside" })
    .png()
    .toBuffer();
  const after = await sharp(navPath)
    .resize({ width: 280, fit: "inside" })
    .png()
    .toBuffer();
  const bh = (await sharp(before).metadata()).height ?? 120;
  const ah = (await sharp(after).metadata()).height ?? 120;
  const rowH = Math.max(bh, ah) + padBox * 2;
  const canvas = await sharp({
    create: {
      width: 280 * 2 + padBox * 3,
      height: rowH,
      channels: 3,
      background: { r: 245, g: 240, b: 230 },
    },
  })
    .png()
    .toBuffer();
  await sharp(canvas)
    .composite([
      { input: before, left: padBox, top: padBox },
      { input: after, left: padBox * 2 + 280, top: padBox },
    ])
    .png()
    .toFile(path.join(evidenceDir, "logo-before-after-ivory.png"));
  console.log("evidence logo-before-after-ivory.png");
}

console.log("Done — authoritative raster variants from original PNG.");
