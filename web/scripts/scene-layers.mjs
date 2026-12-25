// Paints the hero scene in layers, so its flowers can move: `node scripts/scene-layers.mjs`.
// Only needed after a change in ../brand/scene. It writes public/scene/{day,small}-{back,meadow,flora}.webp and lib/flora.ts.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

const root = new URL("..", import.meta.url).pathname, dir = mkdtempSync(join(tmpdir(), "scene-"));
cpSync(join(root, "../brand/scene"), dir, { recursive: true });
const file = join(dir, "scene.mjs");
writeFileSync(file, readFileSync(file, "utf8").replace("items.push([f.g ? f.g + 16 : H + 22, () => plant(cv, L, C, f)])", "items.push([f.g ? f.g + 16 : H + 22, () => { cv.who = 1; plant(cv, L, C, f); cv.who = 0; }])")
  + "\nexport { LAYOUT, PAL, sky, cloud, ridge, mistBand, shores, hut, lake, meadow, plant };");
const S = await import(pathToFileURL(file)), { Canvas, hex, limitPalette } = await import(pathToFileURL(join(dir, "lib.mjs")));

/** A canvas that remembers which pixels were painted, and by whom. */
class Layer extends Canvas {
  constructor(w, h) { super(w, h); this.on = new Int8Array(w * h).fill(-1); this.who = 0; }
  set(x, y, c) { super.set(x, y, c); x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.on[y * this.w + x] = this.who; }
}
const PAD = 60, SCALE = 3;

// Blooms sit a little higher than in the still picture, so that the film below never cuts one.
const MOVES = {
  day: { 104: [112, 422, 24], 105: [214, 418, 18], 108: [262, 428, 13], 111: [186, 424, 9], 112: [137, 432, 7.5], 113: [237, 423, 7.5], 102: [158, 406, 30], 110: [286, 424, 7.5],
    202: [636, 408, 29], 204: [686, 420, 18], 214: [756, 446, 14], 205: [586, 420, 17], 208: [540, 430, 12], 211: [616, 424, 9], 212: [658, 428, 7.5], 213: [563, 424, 7.5] },
  small: { 104: [80, 434, 21], 105: [166, 432, 14], 111: [142, 434, 8.5], 102: [122, 414, 25], 204: [306, 432, 16], 214: [336, 446, 12], 205: [232, 434, 13], 211: [252, 432, 8], 202: [270, 418, 24] },
};
const crop = (cv, keep) => {
  let [a, b, c, d] = [cv.w, cv.h, -1, -1];
  for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) if (keep(cv.on[y * cv.w + x])) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
  const w = c - a + 1, h = d - b + 1, px = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y + b) * cv.w + x + a; if (keep(cv.on[i])) px.set([cv.d[i * 3], cv.d[i * 3 + 1], cv.d[i * 3 + 2], 255], (y * w + x) * 4); }
  return { x: a, y: b, w, h, px };
};
const save = async (px, w, h, name) => { const r = await sharp(px, { raw: { width: w, height: h, channels: 4 } }).resize(w * SCALE, h * SCALE, { kernel: "nearest" }).webp({ lossless: true, effort: 6 }).toFile(join(root, "public/scene", name)); console.log(name, r.width, r.height, `${Math.round(r.size / 1024)} KB`); };
const round = n => Math.round(n * 1000) / 1000;

const out = {};
for (const name of ["day", "small"]) {
  const L = S.LAYOUT[name], raw = S.PAL.day, C = {};
  for (const k in raw) C[k] = Array.isArray(raw[k]) && typeof raw[k][0] === "string" && k !== "glint" ? raw[k].map(hex) : raw[k];
  C.cloud = raw.cloud;
  const flowers = L.flowers.map(f => { const m = MOVES[name][f.seed]; return m ? { ...f, x: m[0], y: m[1], r: m[2] } : f; });

  const back = new Canvas(L.W, L.H);
  S.sky(back, L, C); (L.small ?? []).forEach(c => S.cloud(back, L, C, c)); L.clouds.forEach(c => S.cloud(back, L, C, c));
  L.ridges.forEach(g => S.ridge(back, L, C, g)); S.mistBand(back, L, C, L.lakeTop - 10, 9, 0.75, 90); S.shores(back, L, C); S.mistBand(back, L, C, L.lakeTop - 2, 3, 0.5, 95); S.hut(back, C, ...L.hut); S.lake(back, L, C, Math.min(L.H, L.ground.mid + 14));
  // Nothing shows below the lake, so it is left as one flat tone.
  for (let y = L.ground.mid + 14; y < L.H; y++) for (let x = 0; x < L.W; x++) back.set(x, y, C.grass[3]);
  limitPalette(back, 200);
  const flat = Buffer.alloc(L.W * L.H * 4); for (let i = 0; i < L.W * L.H; i++) flat.set([back.d[i * 3], back.d[i * 3 + 1], back.d[i * 3 + 2], 255], i * 4);
  await save(flat, L.W, L.H, `${name}-back.webp`);

  const grass = new Layer(L.W, L.H); S.meadow(grass, L, C, []);
  const g = crop(grass, o => o >= 0); await save(g.px, g.w, g.h, `${name}-meadow.webp`);

  const sprites = flowers.map(f => {
    let cv, dx = 0;
    if (f.g) { cv = new Layer(L.W, L.H); S.meadow(cv, L, C, [f]); }
    else { cv = new Layer(L.W + 2 * PAD, L.H + 16); cv.who = 1; S.plant(cv, { ...L, W: cv.w }, C, { ...f, x: f.x + PAD }); dx = PAD; }
    const s = crop(cv, o => o === 1); s.x -= dx;
    return { ...s, root: f.x + (f.dx ?? 0), depth: f.r, z: f.g ? f.g + 16 : L.H + 22 };
  });
  // The flowers that visitors plant.
  const seeds = name === "day" ? [[16, "red", [0.3, 0.5, 0.8], 301], [14, "red", [-0.4, 0.6, 0.7], 302], [12, "gold", [0.1, 0.6, 0.79], 303], [15, "red", [-0.1, 0.8, 0.5], 304], [11, "red", [0.5, 0.4, 0.7], 305]].map(([r, c, axis, seed], i) => {
    const cv = new Layer(100, 100); cv.who = 1; S.plant(cv, { W: 100, H: 92 }, C, { x: 50, y: 92 - r * 2.6 - 6, r, axis, roll: i, open: 0.82, seed, c, g: 92, dx: i % 2 ? 4 : -4 });
    const s = crop(cv, o => o === 1); return { ...s, root: 50 + (i % 2 ? 4 : -4), depth: r, z: 0 };
  }) : [];

  // One sheet for them all, packed in rows.
  const all = [...sprites, ...seeds].sort((a, b) => b.h - a.h), AW = name === "day" ? 620 : 380; let x = 0, y = 0, row = 0;
  for (const s of all) { if (x + s.w > AW) { x = 0; y += row + 1; row = 0; } s.ax = x; s.ay = y; x += s.w + 1; row = Math.max(row, s.h); }
  const AH = y + row, sheet = Buffer.alloc(AW * AH * 4);
  for (const s of all) for (let j = 0; j < s.h; j++) s.px.copy(sheet, ((s.ay + j) * AW + s.ax) * 4, j * s.w * 4, (j + 1) * s.w * 4);
  await save(sheet, AW, AH, `${name}-flora.webp`);
  const pack = s => ({ x: s.x, y: s.y, w: s.w, h: s.h, ax: s.ax, ay: s.ay, root: round((s.root - s.x) / s.w), r: s.depth });
  out[name] = { W: L.W, H: L.H, sheet: [AW, AH], meadow: [g.x, g.y, g.w, g.h], ground: [L.ground.mid, L.ground.side, L.ground.pow], flowers: sprites.sort((a, b) => a.z - b.z).map(pack), seeds: seeds.map(pack) };
}
rmSync(dir, { recursive: true });
writeFileSync(join(root, "lib/flora.ts"), `// Written by scripts/scene-layers.mjs. Sizes are in scene pixels.
export interface Sprite { x: number; y: number; w: number; h: number; ax: number; ay: number; /** Where the stem meets the ground, across the sprite. */ root: number; r: number }
export interface Flora { W: number; H: number; sheet: number[]; meadow: number[]; ground: number[]; flowers: Sprite[]; seeds: Sprite[] }
export const DAY: Flora = ${JSON.stringify(out.day)};
export const SMALL: Flora = ${JSON.stringify(out.small)};
`);
