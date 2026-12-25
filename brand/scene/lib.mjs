// Small painting toolkit: seeded noise, OKLab ramps, ordered dither, PNG output.
import zlib from 'node:zlib';
import fs from 'node:fs';

export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const norm = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function rng(seed) {
  let s = seed >>> 0;
  const f = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = a => a[Math.floor(f() * a.length)];
  return f;
}
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y, s = 0) {               // value noise, 0..1
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
  fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function fbm(x, y, oct = 4, s = 0) { let v = 0, a = .5, n = 0; for (let i = 0; i < oct; i++) { v += a * noise(x, y, s + i * 17); n += a; a *= .5; x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; } return v / n; }
export function ridged(x, y, oct = 5, s = 0) { let v = 0, a = .5, n = 0, p = 1; for (let i = 0; i < oct; i++) { let r = 1 - Math.abs(2 * noise(x, y, s + i * 31) - 1); r *= r; v += a * r * p; n += a; p = clamp(r * 1.6); a *= .5; x = x * 2.07 + 3.1; y = y * 2.07 + 9.2; } return v / n; }

// ---- colour
const toLin = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
const toS = c => { c = clamp(c); return Math.round(255 * (c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055)); };
export const lum = ([r, g, b]) => .2126 * toLin(r) + .7152 * toLin(g) + .0722 * toLin(b);
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function toLab(c) {
  const [r, g, b] = c.map(toLin);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
export function fromLab([L, A, B]) {
  const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
  return [toS(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s), toS(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s), toS(-.0041960863 * l - .7034186147 * m + 1.7076147010 * s)];
}
export const mix = (a, b, t) => { const p = toLab(a), q = toLab(b); return fromLab([0, 1, 2].map(i => lerp(p[i], q[i], t))); };
// keys: hex strings (evenly spaced) or [position, hex] pairs
export function ramp(keys, n = keys.length, grade = c => c) {
  const k = keys.map((e, i) => Array.isArray(e) ? [e[0], hex(e[1])] : [i / (keys.length - 1), hex(e)]);
  return Array.from({ length: n }, (_, i) => { const t = n === 1 ? 0 : i / (n - 1); let j = 0; while (j < k.length - 2 && k[j + 1][0] < t) j++; return grade(mix(k[j][1], k[j + 1][1], clamp((t - k[j][0]) / (k[j + 1][0] - k[j][0])))); });
}

// ---- ordered dither
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + .5) / 16;
// amount 1 = dither everywhere; lower values leave flat shapes with a thin dithered seam
export const level = (t, n, x, y, amount = .5) => clamp(Math.floor(clamp(t) * (n - 1) + .5 + (bayer(x, y) - .5) * amount), 0, n - 1);

export class Canvas {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 3); }
  set(x, y, c) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 3; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; }
  get(x, y) { x = clamp(x | 0, 0, this.w - 1); y = clamp(y | 0, 0, this.h - 1); const i = (y * this.w + x) * 3; return [this.d[i], this.d[i + 1], this.d[i + 2]]; }
  shade(x, y, r, t, amount = .5) { this.set(x, y, r[level(t, r.length, x | 0, y | 0, amount)]); }
  veil(x, y, c, a, steps = 6, amount = 1) { if (a <= 0) return; const l = level(a, steps + 1, x, y, amount) / steps; if (l > 0) this.set(x, y, l >= 1 ? c : mixC(this.get(x, y), c, l)); }
  clone() { const c = new Canvas(this.w, this.h); c.d.set(this.d); return c; }
}
const mc = new Map();
function mixC(a, b, t) { const k = (a[0] << 16 | a[1] << 8 | a[2]) * 4096 + ((b[0] * 7 + b[1] * 13 + b[2] * 31) & 255) * 16 + Math.round(t * 12); let v = mc.get(k); if (!v) mc.set(k, v = mix(a, b, t)); return v; }
export { mixC };

// Merge near-identical colours until at most n remain (k-means in OKLab).
export function limitPalette(cv, n = 200) {
  const count = new Map();
  for (let i = 0; i < cv.d.length; i += 3) { const k = cv.d[i] << 16 | cv.d[i + 1] << 8 | cv.d[i + 2]; count.set(k, (count.get(k) || 0) + 1); }
  const cols = [...count].map(([k, c]) => ({ k, w: Math.sqrt(c), lab: toLab([k >> 16, k >> 8 & 255, k & 255]) }));
  if (cols.length <= n) return cols.length;
  const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  cols.sort((a, b) => b.w - a.w);
  const cen = [cols[0].lab.slice()], dm = cols.map(c => dist(c.lab, cen[0]));
  while (cen.length < n) { let bi = 0, bv = -1; cols.forEach((c, i) => { const v = dm[i] * c.w; if (v > bv) { bv = v; bi = i; } }); const p = cols[bi].lab.slice(); cen.push(p); cols.forEach((c, i) => { const v = dist(c.lab, p); if (v < dm[i]) dm[i] = v; }); }
  for (let it = 0; it < 5; it++) {
    const sum = cen.map(() => [0, 0, 0, 0]);
    for (const c of cols) { let b = 0, bv = 9; for (let j = 0; j < n; j++) { const v = dist(c.lab, cen[j]); if (v < bv) { bv = v; b = j; } } c.c = b; const s = sum[b]; s[0] += c.lab[0] * c.w; s[1] += c.lab[1] * c.w; s[2] += c.lab[2] * c.w; s[3] += c.w; }
    sum.forEach((s, j) => { if (s[3]) cen[j] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  const out = cen.map(fromLab), map = new Map(cols.map(c => [c.k, out[c.c]]));
  for (let i = 0; i < cv.d.length; i += 3) { const o = map.get(cv.d[i] << 16 | cv.d[i + 1] << 8 | cv.d[i + 2]); cv.d[i] = o[0]; cv.d[i + 1] = o[1]; cv.d[i + 2] = o[2]; }
  return n;
}

const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const v of b) c = T[(c ^ v) & 255] ^ c >>> 8; return ~c >>> 0; };
export function savePNG(file, cv, { scale = 1, crop = [0, 0, cv.w, cv.h], outW, outH } = {}) {
  const [cx, cy, cw, ch] = crop, W = outW || cw * scale, H = outH || ch * scale, raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) { const sy = cy + Math.floor(y / scale); let o = y * (W * 3 + 1) + 1; for (let x = 0; x < W; x++) { const i = (sy * cv.w + cx + Math.floor(x / scale)) * 3; raw[o++] = cv.d[i]; raw[o++] = cv.d[i + 1]; raw[o++] = cv.d[i + 2]; } }
  const chunk = (t, d) => { const b = Buffer.alloc(d.length + 12); b.writeUInt32BE(d.length); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, d.length + 8)), d.length + 8); return b; };
  const h = Buffer.alloc(13); h.writeUInt32BE(W); h.writeUInt32BE(H, 4); h[8] = 8; h[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(raw, { level: 3 })), chunk('IEND', Buffer.alloc(0))]));
}
