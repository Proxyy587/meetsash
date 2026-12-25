// Plants. Poppies are small 3D models (petals, pod, stamens) lit, self-shadowed and then painted with a short ramp.
import { rng, noise, clamp, lerp, smooth, norm, cross, dot, level } from './lib.mjs';

const LIGHT = norm([.62, .6, .5]);
const LX = norm(cross([0, 1, 0], LIGHT)), LY = cross(LIGHT, LX);

// x,y = centre of the bloom, r = petal length, axis = where the flower looks (x right, y up, z to viewer)
export function poppy(cv, P, o) {
  const { x, y, r, axis = [0, .5, .8], roll = 0, open = .8, seed = 1, colour = 'red' } = o;
  const R = rng(seed), n = norm(axis);
  let u = norm(cross(Math.abs(n[1]) > .95 ? [1, 0, 0] : [0, 1, 0], n)); const v0 = cross(n, u);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const e1 = u.map((c, i) => c * cr + v0[i] * sr), e2 = u.map((c, i) => -c * sr + v0[i] * cr);
  const W = Math.ceil(r * 2.9), H = W, c0 = W / 2;
  const zb = new Float32Array(W * H).fill(-1e9), id = new Int8Array(W * H).fill(-1), tt = new Float32Array(W * H), mat = new Uint8Array(W * H);
  const SM = Math.ceil(W * .8), sh = new Float32Array(SM * SM).fill(-1e9), sc = SM / W;
  const phiMax = lerp(1.95, 1.12, open), S = r / Math.max(phiMax * .72, .9);
  const petals = [];
  for (let k = 0; k < 4; k++) petals.push({ a: k * Math.PI / 2 * (k % 2 ? 1 : 1) + R.range(-.14, .14), outer: k % 2 === 0, half: (k % 2 === 0 ? 1.08 : .9) * R.range(.95, 1.06), len: R.range(.93, 1.06) * (k % 2 === 0 ? 1.04 : .96), p: R() * 9, p2: R() * 9, s: seed * 7 + k, lift: k % 2 === 0 ? R.range(.04, .16) : R.range(-.3, -.12) });
  const surf = (q, uu, vv) => {
    const edge = 1 - .3 * Math.abs(uu) ** 3.6 - .022 * (1 + Math.sin(uu * 4.6 + q.p)) - .035 * noise(uu * 5 + 9, q.p, q.s);
    const phi = vv * phiMax * edge * q.len, th = q.a + uu * q.half * (1 - .1 * vv);
    const w = vv * vv * (.07 * Math.sin(uu * 3.6 + q.p) + .035 * Math.sin(uu * 7.5 + q.p2)) + vv ** 6 * .018 * Math.sin(uu * 17 + q.p);
    const rad = S * (1 + (q.outer ? .06 : .02)) * (1 + w), ph = phi + q.lift * vv;
    const s = Math.sin(ph) * rad, h = (1 - Math.cos(ph)) * rad * lerp(1, .72, open);
    const a = Math.cos(th) * s, b = Math.sin(th) * s, d = h - S * .3 * lerp(1.5, .8, open);
    return [e1[0] * a + e2[0] * b + n[0] * d, e1[1] * a + e2[1] * b + n[1] * d, e1[2] * a + e2[2] * b + n[2] * d];
  };
  const pts = [], nu = Math.ceil(r * 3.4) + 14, nv = Math.ceil(r * 2.4) + 10;
  petals.forEach((q, k) => {
    for (let i = 0; i <= nu; i++) for (let j = 1; j <= nv; j++) {
      const uu = i / nu * 2 - 1, vv = j / nv, p = surf(q, uu, vv);
      const a = surf(q, uu + .03, vv), b = surf(q, uu, vv + .03);
      let nn = norm(cross(a.map((c, m) => c - p[m]), b.map((c, m) => c - p[m])));
      const fold = (Math.sin(uu * 17 + q.p + noise(uu * 6, vv * 2, q.s) * 5) * .5 + (noise(uu * 26, vv * 1.5, q.s) - .5) * 1.1) * (.25 + .75 * vv);
      pts.push([p[0], p[1], p[2], nn, uu, vv, k, fold]);
      const sx = Math.round((dot(p, LX) + c0) * sc), sy = Math.round((dot(p, LY) + c0) * sc), sd = dot(p, LIGHT);
      if (sx >= 0 && sy >= 0 && sx < SM && sy < SM && sd > sh[sy * SM + sx]) sh[sy * SM + sx] = sd;
    }
  });
  const lit = p => { let s = 0, m = 0; const a = (dot(p, LX) + c0) * sc, b = (dot(p, LY) + c0) * sc, d = dot(p, LIGHT) + r * .09 + .6; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const X = Math.round(a + i), Y = Math.round(b + j); if (X < 0 || Y < 0 || X >= SM || Y >= SM) continue; m++; if (sh[Y * SM + X] <= d) s++; } return m ? s / m : 1; };
  const put = (px, py, pz, t, m, k) => { const X = Math.round(px + c0), Y = Math.round(c0 - py); if (X < 0 || Y < 0 || X >= W || Y >= H) return; const i = Y * W + X; if (pz > zb[i]) { zb[i] = pz; tt[i] = t; mat[i] = m; id[i] = k; } };
  for (const q of pts) {
    const [px, py, pz, nn, uu, vv, k, fold] = q;
    const front = dot(nn, n) * 1 , facing = nn[2] >= 0 ? 1 : -1, N = nn.map(c => c * facing), L = dot(N, LIGHT);
    const inside = (nn[2] >= 0) === (dot(nn, [0, 0, 1]) >= 0) && dot(N, n) > 0;
    const s = lit([px, py, pz]);
    let t = .2 + .58 * Math.max(0, L) * lerp(.25, 1, s) + .3 * Math.max(0, -L) * s;       // reflected + transmitted light
    t += fold * .085 + (inside ? (vv - .62) * .2 : .02 + (vv - .5) * .1) + smooth(.93, 1, vv) * .07;
    let m = 0;
    if (inside && vv < .33 + .07 * Math.sin(uu * 9 + k) - .1 * Math.abs(uu)) { m = 1; t = .25 + .35 * Math.max(0, L) * s + fold * .1; }
    put(px, py, pz, t, m, k);
  }
  const at = (a, b, d) => [e1[0] * a + e2[0] * b + n[0] * d, e1[1] * a + e2[1] * b + n[1] * d, e1[2] * a + e2[2] * b + n[2] * d];
  const base = -S * .3 * lerp(1.5, .8, open);
  if (r > 7) {
    const ns = Math.round(26 + r * 1.3);
    for (let i = 0; i < ns; i++) {
      const a = i * 2.39996, len = r * R.range(.24, .4), o0 = r * .1, st = Math.ceil(len) + 2;
      for (let j = 0; j <= st; j++) { const f = j / st, p = at(Math.cos(a) * (o0 + len * .72 * f), Math.sin(a) * (o0 + len * .72 * f), base + r * .06 + len * .62 * f); if (j < st) put(p[0], p[1], p[2] + 1, .15 + f * .3, 1, 5); else { const B = r > 24 ? 2 : 1; for (let q = 0; q < B; q++) for (let w = 0; w < B; w++) put(p[0] + q, p[1] + w, p[2] + 2, q && w ? .95 : .35, 3, 6); } }
    }
    const pr = r * .155, ph = r * .3;
    for (let i = 0; i < 700; i++) {
      const a = R() * 6.283, f = Math.sqrt(R()), top = R() < .55;
      const p = top ? at(Math.cos(a) * pr * f * 1.12, Math.sin(a) * pr * f * 1.12, base + ph + pr * .3 * (1 - f * f)) : at(Math.cos(a) * pr * (.75 + .25 * f), Math.sin(a) * pr * (.75 + .25 * f), base + ph * f);
      const N = norm(top ? at(Math.cos(a) * f * .7, Math.sin(a) * f * .7, 1) : at(Math.cos(a), Math.sin(a), .1));
      const ray = top && Math.abs(Math.sin(a * 5)) < .28 && f > .2;
      put(p[0], p[1], p[2] + 3, .3 + .6 * Math.max(0, dot(N, LIGHT)) - (ray ? .4 : 0) - (top && f > .92 ? .2 : 0), 2, 7);
    }
  }
  const ramps = [P[colour], colour === 'red' ? P.blotch : P.blotchGold, P.pod, colour === 'red' ? P.anther : P.antherGold];
  const X0 = Math.round(x - c0), Y0 = Math.round(y - c0), gap = r * .07 + .8;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const q = j * W + i; if (id[q] < 0) continue;
    let t = tt[q];
    if (mat[q] < 2) {                                                                   // petal edges: lit lip in front, dark crease behind
      let crease = 0, lip = 0;
      for (const [dx, dy, w] of [[1, 0, 1], [0, -1, 1], [-1, 0, .8], [0, 1, .8]]) { const a = i + dx, b = j + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue; const e = b * W + a; if (id[e] >= 0 && zb[e] > zb[q] + gap && id[e] < 5) crease = Math.max(crease, w); else if ((id[e] < 0 || zb[e] < zb[q] - gap) && (dx > 0 || dy < 0)) lip = 1; else if (id[e] < 0) crease = Math.max(crease, .55); }
      t += lip * .12 - crease * .24;
    }
    const rm = ramps[mat[q]]; cv.set(X0 + i, Y0 + j, rm[level(t, rm.length, X0 + i, Y0 + j, .45)]);
  }
}

// tapered, softly rounded stroke along a cubic; used for stems, leaves and blades
export function stroke(cv, ramp, p, w0, w1, { t0 = .4, t1 = .7, round = .3, mid = .4, dither = .4 } = {}) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = p, L = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2), N = Math.ceil(L * 1.6) + 2;
  for (let i = 0; i <= N; i++) {
    const f = i / N, g = 1 - f, a = g * g * g, b = 3 * g * g * f, c = 3 * g * f * f, d = f * f * f;
    const x = a * x0 + b * x1 + c * x2 + d * x3, y = a * y0 + b * y1 + c * y2 + d * y3;
    let dx = 3 * (g * g * (x1 - x0) + 2 * g * f * (x2 - x1) + f * f * (x3 - x2)), dy = 3 * (g * g * (y1 - y0) + 2 * g * f * (y2 - y1) + f * f * (y3 - y2)); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = (f < mid ? lerp(w0, Math.max(w0, w1), f / mid) : lerp(Math.max(w0, w1), Math.min(w1, w0 * .2), (f - mid) / (1 - mid))) / 2;
    let nx = -dy, ny = dx; if (nx * .7 - ny * .7 < 0) { nx = -nx; ny = -ny; }              // n points to the light (up, right)
    const m = Math.max(0, Math.ceil(w * 1.6));
    for (let s = -m; s <= m; s++) { const q = m ? s / m : 0; cv.shade(Math.round(x + nx * w * q), Math.round(y + ny * w * q), ramp, lerp(t0, t1, f) + q * round, dither); }
  }
}
export function leaf(cv, ramp, x, y, ang, len, seed, t = .45) {                          // deeply cut poppy leaf
  const R = rng(seed), bend = R.range(-.5, .5), n = Math.max(4, Math.round(len / 5)), pt = f => { const a = ang + bend * f; return [x + Math.cos(a) * len * f, y - Math.sin(a) * len * f + len * .22 * f * f, a - .4 * f]; };
  for (const side of [-1, 1]) for (let i = 1; i < n; i++) {
    const f = i / n, [px, py, a] = pt(f), l = len * .34 * Math.sin(Math.PI * (f * .8 + .16)) * R.range(.8, 1.15), b = a + side * R.range(.7, .95), ex = px + Math.cos(b) * l, ey = py - Math.sin(b) * l + l * .12;
    const up = Math.sin(b) * .6 + Math.cos(b) * .5;
    stroke(cv, ramp, [px, py, lerp(px, ex, .3), lerp(py, ey, .3), lerp(px, ex, .7) , lerp(py, ey, .7) - 1, ex, ey], Math.max(1, l * .3), Math.max(1.4, l * .34), { t0: t - .14 + up * .12, t1: t + .1 + up * .16, round: .13, mid: .5 });
  }
  const a = pt(0), b = pt(.33), c = pt(.66), d = pt(1); stroke(cv, ramp, [a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]], Math.max(1, len * .05), 1, { t0: t + .1, t1: t + .32, round: .1 });
}
export function stem(cv, P, x0, y0, x1, y1, w, seed, hair = true) {
  const R = rng(seed), b = R.range(-1, 1) * Math.abs(y1 - y0) * .16, p = [x0, y0, x0 + b * .4, lerp(y0, y1, .35), x1 + b, lerp(y0, y1, .7), x1, y1];
  if (hair && w > 1.6) for (let i = 0; i < Math.abs(y1 - y0) / 2.6; i++) { const f = R(), g = 1 - f, x = g ** 3 * p[0] + 3 * g * g * f * p[2] + 3 * g * f * f * p[4] + f ** 3 * p[6], y = g ** 3 * p[1] + 3 * g * g * f * p[3] + 3 * g * f * f * p[5] + f ** 3 * p[7], s = R() < .5 ? -1 : 1; for (let k = 1; k <= 1 + w * .7; k++) cv.shade(Math.round(x + s * (w / 2 + k)), Math.round(y - k * .4), P.stem, s > 0 ? .85 : .4, .2); }
  stroke(cv, P.stem, p, w * 1.1, w, { t0: .3, t1: .62, round: .34, mid: .9 });
}
export function bud(cv, P, x0, y0, x, y, r, seed, split = true) {                         // hooked stem, nodding hairy bud
  const s = x > x0 ? 1 : -1, R = rng(seed);
  stroke(cv, P.stem, [x0, y0, x0 + s * r * .3, lerp(y0, y, .6), x - s * r * 2.6, y - r * 4.6, x, y - r * .9], Math.max(1.3, r * .3), Math.max(1.3, r * .3), { t0: .3, t1: .75, round: .3, mid: .9 });
  const h = r * 1.5, tilt = s * .22;
  for (let j = -Math.ceil(h); j <= h; j++) for (let i = -Math.ceil(r * 1.4); i <= r * 1.4; i++) {
    const a = i + j * tilt, X = a / (r * .82), Y = j / h, d = X * X + Y * Y; if (d > 1) continue;
    const z = Math.sqrt(1 - d), l = X * .55 - Y * .55 + z * .5, red = split && Math.abs(X - .18 + Y * .15) < .2 * smooth(-.5, .7, Y) + .02 && Y > -.3;
    cv.shade(x + i, y + j, red ? P.red : P.stem, red ? .38 + l * .4 : .22 + l * .62 - (split && Math.abs(X - .18 + Y * .15) < .34 && Y > -.25 ? .12 : 0) + (R() < .12 ? .16 : 0), .4);
  }
  for (let k = 0; k < r * 3; k++) { const a = R() * 6.283, X = Math.cos(a), Y = Math.sin(a); for (let q = 1; q <= 1 + r * .16; q++) cv.shade(Math.round(x + X * (r * .82 + q - .6) - Y * h * tilt), Math.round(y + Y * (h + q - .6)), P.stem, X > 0 || Y < -.3 ? .88 : .45, .2); }
}
export function seedpod(cv, P, x0, y0, x, y, r, seed) {
  stem(cv, P, x0, y0, x, y + r, Math.max(1.3, r * .3), seed, false);
  for (let j = -Math.round(r); j <= r * 1.2; j++) { const f = (j + r) / (2.2 * r), w = r * .78 * Math.sin(Math.PI * clamp(.24 + f * .72)) ; for (let i = -Math.round(w); i <= w; i++) { const q = i / (w || 1); cv.shade(x + i, y + j, P.pod, .42 + q * .34 - Math.abs(Math.sin(q * 5)) * .1 - f * .1, .4); } }
  for (let j = 0; j < Math.max(2, r * .3); j++) for (let i = -Math.round(r * .8); i <= r * .8; i++) cv.shade(x + i, y - r - j + (Math.abs(i) > r * .6 ? 1 : 0), P.pod, (j ? .75 : .15) + (i % 3 ? 0 : -.2), .2);
}
// distant blooms, drawn by hand. digits index a 5-step ramp, d = dark heart
const SPR = [
  [['.3.', '242', '.1.'], ['34', '21'], ['.4', '32', '.1']],
  [['.34.', '2343', '12d2', '.11.'], ['3..4', '2343', '1222', '.11.'], ['.43.', '3332', '2d21', '.1..']],
  [['..34..', '.3344.', '232343', '12d232', '122121', '..11..'], ['3...4.', '333344', '232343', '122332', '.1121.', '..11..'], ['.344..', '334432', '2332d2', '123221', '.1221.', '..1...']],
  [['..33.44..', '.3344443.', '233334432', '2232d3332', '122dd2321', '.1222221.', '..11.11..'], ['.3....44.', '333..3444', '233233443', '223233332', '122223321', '.1122221.', '...111...'], ['...444...', '.3344443.', '333444322', '2233d3222', '12322d221', '.1222211.', '...11....']],
];
export function tiny(cv, r5, dark, x, y, size, flip) { const v = SPR[clamp(size, 0, 3)], s = v[Math.abs(Math.round(x * 7 + y * 3)) % v.length]; s.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') cv.set(Math.round(x) + (flip ? row.length - 1 - i : i) - (row.length >> 1), Math.round(y) + j - (s.length >> 1), c === 'd' ? dark : r5[+c]); })); }

export function conifer(cv, ramp, x, y, h, seed, t = 0, set = null) {
  const R = rng(seed), W = h * R.range(.2, .27), tiers = Math.max(3, Math.round(h / 3.4)), lean = R.range(-.03, .03);
  for (let j = 0; j < h; j++) {
    const f = j / h, k = (f * tiers) % 1, w = f < .05 ? 0 : W * (f ** .85) * (.55 + .5 * k) + (R() - .5) * .8, cx = x + lean * (h - j);
    if (f > .94) { cv.shade(Math.round(cx), Math.round(y - h + j), ramp, .1 + t, .2); continue; }
    for (let i = -Math.round(w); i <= Math.round(w); i++) { const q = w > .5 ? i / w : 0; cv.shade(Math.round(cx + i), Math.round(y - h + j), ramp, clamp(.3 + q * .34 + (k > .7 ? -.16 : .08) + (1 - f) * .1 + (R() - .5) * .14) + t, .35); }
  }
}

export function daisy(cv, P, x, y, r, seed) {
  const R = rng(seed), n = 11; for (let k = 0; k < n; k++) { const a = k / n * 6.283 + R() * .2, ex = Math.cos(a) * r, ey = -Math.sin(a) * r * .72; stroke(cv, P.white, [x, y, x + ex * .3, y + ey * .3, x + ex * .7, y + ey * .7, x + ex, y + ey], r * .2, r * .34, { t0: .3, t1: .62 + Math.cos(a - .8) * .3, round: .15, mid: .7 }); }
  const c = r * .3; for (let j = -Math.ceil(c); j <= c; j++) for (let i = -Math.ceil(c); i <= c; i++) if (i * i + j * j <= c * c + .4) cv.shade(x + i, y + j, P.gold, .55 + (i - j) / (c + 1) * .25, .3);
}
