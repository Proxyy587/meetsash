// Sash scene: an original alpine morning (and its dusk). Usage: node scene.mjs <day|small|dusk> <outDir>
import path from 'node:path';
import { clamp, lerp, smooth, norm, dot, rng, noise, fbm, ridged, ramp, hex, mix, mixC, lum, toLab, fromLab, bayer, level, Canvas, limitPalette, savePNG } from './lib.mjs';
import { poppy, stroke, leaf, stem, bud, seedpod, tiny, conifer, daisy } from './flora.mjs';

// ------------------------------------------------------------------ layouts (scene pixels; each becomes 3x3 on output)
const DAY = {
  W: 800, H: 500, hor: 306, lakeTop: 330, glow: .6, seed: 11,
  clouds: [
    { x: 716, base: 236, lobes: [[-6, -92, 50], [44, -66, 54], [-52, -52, 40], [92, -30, 48], [-86, -20, 28], [-20, -26, 46], [44, -20, 44], [-118, -6, 17], [-140, -1, 9]], seed: 5 },
    { x: 62, base: 196, lobes: [[-34, -62, 46], [16, -44, 38], [-74, -40, 40], [52, -20, 27], [-10, -18, 36], [82, -7, 16], [102, -1, 9]], seed: 9 },
  ],
  small: [
    { x: 236, base: 262, lobes: [[-22, -7, 11], [-6, -12, 14], [12, -8, 11], [28, -3, 7], [-38, -2, 6]], seed: 41, melt: .8 },
    { x: 566, base: 270, lobes: [[-26, -3, 7], [-10, -8, 11], [8, -10, 12], [24, -4, 8]], seed: 43, melt: .8 },
  ],
  ridges: [
    { base: 336, mist: .66, tone: 'far', peaks: [[20, 60, 110], [120, 52, 110], [215, 50, 90], [318, 40, 90], [408, 46, 100], [506, 40, 90], [596, 56, 110], [700, 60, 120]], rough: .7, snow: .5, seed: 3 },
    { base: 338, mist: .2, tone: 'high', peaks: [[74, 126, 140], [4, 92, 110], [142, 62, 88], [196, 34, 76], [688, 86, 78], [730, 146, 130], [796, 106, 116], [636, 34, 60]], rough: 1, snow: .5, seed: 7 },
    { base: 338, mist: .42, tone: 'mid', peaks: [[-10, 74, 130], [84, 52, 110], [176, 40, 100], [268, 28, 90], [348, 14, 70], [812, 80, 140], [716, 60, 120], [624, 42, 110], [536, 26, 90], [466, 12, 70]], rough: .55, snow: 9, seed: 21, trees: 5 },
    { base: 338, mist: .16, tone: 'mid', peaks: [[-30, 62, 120], [60, 46, 100], [150, 32, 90], [236, 20, 70], [830, 72, 130], [736, 50, 110], [650, 36, 90], [580, 20, 70]], rough: .5, snow: 9, seed: 22, trees: 7 },
  ],
  shore: { left: [250, 34], right: [590, 40], seed: 4 },
  ground: { mid: 398, side: 44, pow: 1.7 },
  hut: [203, 330],
};
const SMALL = {
  W: 400, H: 500, hor: 306, lakeTop: 330, glow: .56, seed: 12,
  clouds: [
    { x: 384, base: 236, lobes: [[8, -84, 44], [-34, -46, 36], [40, -50, 44], [-66, -18, 23], [-14, -22, 38], [30, -20, 40], [-92, -6, 14], [-110, -1, 8]], seed: 5 },
    { x: 0, base: 178, lobes: [[-14, -48, 36], [22, -30, 29], [-40, -26, 34], [50, -12, 20], [4, -12, 26], [72, -4, 11], [86, -1, 6]], seed: 9 },
  ],
  small: [{ x: 112, base: 256, lobes: [[-22, -7, 10], [-6, -11, 13], [12, -7, 10], [28, -3, 7]], seed: 41, melt: .8 }],
  ridges: [
    { base: 336, mist: .66, tone: 'far', peaks: [[-10, 60, 110], [96, 50, 90], [176, 44, 80], [240, 38, 80], [330, 54, 100], [410, 60, 100]], rough: .7, snow: .5, seed: 3 },
    { base: 338, mist: .2, tone: 'high', peaks: [[14, 110, 118], [74, 52, 80], [384, 134, 112], [346, 62, 62], [306, 30, 54], [436, 100, 110]], rough: 1, snow: .5, seed: 7 },
    { base: 338, mist: .42, tone: 'mid', peaks: [[-30, 70, 110], [40, 46, 90], [104, 30, 80], [158, 14, 60], [430, 72, 110], [350, 48, 100], [286, 28, 80], [236, 12, 60]], rough: .55, snow: 9, seed: 21, trees: 5 },
    { base: 338, mist: .16, tone: 'mid', peaks: [[-40, 60, 100], [30, 36, 80], [86, 20, 60], [440, 66, 110], [360, 40, 80], [310, 22, 60]], rough: .5, snow: 9, seed: 22, trees: 7 },
  ],
  shore: { left: [128, 32], right: [292, 34], seed: 4 },
  ground: { mid: 396, side: 34, pow: 1.7 }, hut: [97, 330],
  flowers: [
    { x: 112, y: 366, r: 8, k: 'bud', seed: 106, dx: -14 },
    { x: 44, y: 388, r: 42, axis: [.42, .46, .78], roll: .5, open: .86, seed: 101, dx: 12 },
    { x: 122, y: 424, r: 26, axis: [.3, .86, .42], roll: .2, open: .6, seed: 102, dx: -10 },
    { x: 4, y: 452, r: 28, axis: [.5, .35, .8], roll: 1.1, open: .9, seed: 103 },
    { x: 76, y: 456, r: 23, axis: [.12, .6, .79], roll: .8, open: .85, seed: 104, c: 'gold' },
    { x: 164, y: 456, r: 15, axis: [.45, .5, .72], roll: .1, open: .8, seed: 105, g: 499 },
    { x: 160, y: 414, r: 8.5, axis: [.4, .5, .7], open: .8, seed: 109, g: 452 },
    { x: 136, y: 472, r: 9, k: 'daisy', seed: 111 },
    { x: 282, y: 364, r: 7, k: 'pod', seed: 206, dx: 8 },
    { x: 236, y: 396, r: 6, k: 'bud', seed: 207, dx: 10 },
    { x: 346, y: 384, r: 45, axis: [-.36, .44, .82], roll: .3, open: .9, seed: 201, dx: -10 },
    { x: 268, y: 430, r: 25, axis: [-.62, .7, .16], roll: .6, open: .5, seed: 202, dx: 14 },
    { x: 394, y: 454, r: 30, axis: [-.45, .3, .84], roll: .7, open: .88, seed: 203 },
    { x: 306, y: 454, r: 17, axis: [-.3, .62, .72], roll: 1.3, open: .8, seed: 204, c: 'gold' },
    { x: 332, y: 476, r: 13, axis: [.25, .75, .6], roll: .4, open: .7, seed: 214, c: 'gold' },
    { x: 228, y: 462, r: 14, axis: [-.4, .5, .74], roll: .4, open: .82, seed: 205, g: 501 },
    { x: 214, y: 424, r: 8, axis: [-.4, .5, .7], open: .8, seed: 209, g: 458, c: 'gold' },
    { x: 258, y: 472, r: 9, k: 'daisy', seed: 211 },
  ],
};
const DUSK = {
  W: 667, H: 300, hor: 206, lakeTop: 226, glow: .6, seed: 13, pal: 'dusk', near: .72,
  clouds: [
    { x: 632, base: 156, lobes: [[-4, -56, 34], [36, -44, 38], [-36, -28, 27], [70, -24, 34], [-62, -10, 18], [-14, -14, 30], [36, -12, 30], [-84, -4, 11], [-98, -1, 6]], seed: 5 },
    { x: 40, base: 126, lobes: [[-34, -36, 30], [14, -34, 24], [-60, -22, 28], [42, -12, 17], [-6, -10, 24], [58, -4, 10], [72, -1, 6]], seed: 9 },
  ],
  ridges: [
    { base: 232, mist: .6, tone: 'far', peaks: [[10, 48, 90], [100, 42, 90], [180, 40, 80], [262, 32, 75], [340, 37, 85], [420, 32, 75], [500, 31, 80], [590, 48, 100]], rough: .7, snow: .5, seed: 3 },
    { base: 234, mist: .16, tone: 'high', peaks: [[52, 94, 104], [2, 70, 90], [104, 44, 62], [566, 62, 66], [604, 110, 112], [660, 80, 100], [532, 18, 40]], rough: 1, snow: .5, seed: 25 },
    { base: 234, mist: .36, tone: 'mid', peaks: [[-10, 58, 108], [70, 40, 90], [146, 31, 84], [224, 21, 74], [290, 10, 58], [677, 62, 116], [597, 46, 100], [520, 32, 90], [446, 20, 74], [390, 9, 58]], rough: .55, snow: 9, seed: 21, trees: 4.5 },
    { base: 234, mist: .1, tone: 'mid', peaks: [[-26, 48, 100], [50, 35, 84], [124, 25, 75], [196, 15, 58], [692, 56, 108], [614, 38, 90], [542, 27, 75], [484, 15, 58]], rough: .5, snow: 9, seed: 22, trees: 6 },
  ],
  shore: { left: [208, 26], right: [492, 30], seed: 4 },
  ground: { mid: 268, side: 28, pow: 1.7 }, hut: [168, 226],
  stars: 210, drift: .5, moon: [566, 36, 10],
  flowers: [
    { x: 110, y: 226, r: 6.5, k: 'bud', seed: 106, dx: -12 },
    { x: 46, y: 238, r: 33, axis: [.42, .46, .78], roll: .5, open: .8, seed: 101, dx: 8 },
    { x: 122, y: 254, r: 21, axis: [.3, .86, .42], roll: .2, open: .55, seed: 102, dx: -8 },
    { x: 0, y: 268, r: 24, axis: [.5, .35, .8], roll: 1.1, open: .85, seed: 103 },
    { x: 82, y: 270, r: 17, axis: [.12, .6, .79], roll: .8, open: .8, seed: 104, c: 'gold' },
    { x: 164, y: 268, r: 12, axis: [.45, .5, .72], roll: .1, open: .7, seed: 105 },
    { x: 206, y: 274, r: 8, axis: [-.2, .7, .6], open: .65, seed: 108 },
    { x: 556, y: 226, r: 6, k: 'pod', seed: 206, dx: 8 },
    { x: 614, y: 240, r: 35, axis: [-.36, .44, .82], roll: .3, open: .82, seed: 201, dx: -8 },
    { x: 540, y: 256, r: 21, axis: [-.62, .7, .16], roll: .6, open: .45, seed: 202, dx: 12 },
    { x: 660, y: 270, r: 24, axis: [-.45, .3, .84], roll: .7, open: .85, seed: 203 },
    { x: 576, y: 268, r: 14, axis: [.1, .6, .79], roll: 1.3, open: .8, seed: 204, c: 'gold' },
    { x: 500, y: 266, r: 12, axis: [-.4, .5, .74], roll: .4, open: .72, seed: 205 },
    { x: 464, y: 275, r: 8, axis: [.2, .8, .5], open: .6, seed: 208 },
  ],
};
const LAYOUT = { day: DAY, small: SMALL, dusk: DUSK };

// ------------------------------------------------------------------ colour
const PAL = {
  day: {
    sky: [[0, '#6C9FEA'], [.2, '#7FB0F1'], [.42, '#9CC5F6'], [.6, '#BBD9F6'], [.74, '#D9E3EC'], [.86, '#F3DFCE'], [1, '#FDCDA2']],
    cloud: ['#8FA9E0', '#A3B8E8', '#B9C6EC', '#CFD2EA', '#E6DBE2', '#F6E2D6', '#FFEBD3', '#FFF5E2', '#FFFCF3'],
    hutWall: ['#3A2230', '#5E3636', '#8A5140', '#BC7A52', '#E3A973'], hutRoof: ['#4A3040', '#6F4650', '#A76C62', '#E8B08A'],
    haze: '#C3D2EC', warm: '#FBDCC0',
    rock: ['#3C4F8C', '#4C619F', '#6278B2', '#8089B6', '#AB98AF', '#D6AB9C', '#F2C39C'],
    snow: ['#6F8BCD', '#8AA4DC', '#A9BCE8', '#D0D2EA', '#F9DDCD', '#FFEDD6', '#FFFAEC'],
    wood: ['#25476A', '#2F5A74', '#3F6F78', '#5B8778', '#87A070', '#B9B873'],
    tree: ['#122F46', '#173D50', '#1F4E55', '#2F6455', '#4F8052', '#86A24F', '#C3C05F'],
    lake: '#86B0E4', glint: ['#C7DDF3', '#FBE3CB', '#FFF3DC'],
    grass: ['#0E2C33', '#143B3A', '#1B4E3F', '#276641', '#3F8043', '#639A45', '#93B44B', '#C6CC5E', '#EDE28A'],
    stem: ['#12332F', '#1D4B38', '#336A3F', '#5A8A45', '#93AD55', '#D3CF7E'],
    pod: ['#26432F', '#4A6B3A', '#7C9647', '#B3BC62', '#E6DE9A'],
    red: ['#4E0C1F', '#7A1220', '#A31A20', '#C8301A', '#E03A22', '#F2452D', '#FA6440', '#FF8A5C', '#FFB386', '#FFDCB8'],
    gold: ['#7A2E12', '#A84A10', '#D26C10', '#EE8E1A', '#FFB52E', '#FFC94F', '#FFDD7C', '#FFF0B8'],
    blotch: ['#170A1C', '#2A0D22', '#451026', '#6A1828'], blotchGold: ['#8A3A10', '#B45A12', '#D87E1A', '#F0A028'],
    anther: ['#1B1026', '#34203F', '#6B5672', '#D9C2A8'], antherGold: ['#B45A12', '#E08C1C', '#FFC94F', '#FFF0B8'],
    white: ['#7C93B8', '#A9BAD6', '#D5DCE8', '#FBF3E4', '#FFFFFF'], blue: ['#2F3F8F', '#4356B4', '#5F78D6', '#8AA2EE', '#C3D0FA'],
  },
  dusk: {
    sky: [[0, '#151C44'], [.25, '#202A60'], [.48, '#353A78'], [.66, '#554483'], [.8, '#7A4C80'], [.91, '#A05772'], [1, '#C46A62']],
    cloud: ['#262C62', '#323672', '#42407F', '#584A89', '#73558C', '#935F88', '#B26C80', '#CC7F7A', '#E09C82'],
    haze: '#4B4882', warm: '#8F587A',
    rock: ['#171B45', '#1F2452', '#2A2E62', '#3A3871', '#53447C', '#774F7E', '#9E5E78'],
    snow: ['#2D3878', '#3C478A', '#525699', '#7064A2', '#9873A2', '#C1859A', '#E0A394'],
    wood: ['#10183A', '#151F42', '#1C2A4B', '#293753', '#3E455C', '#5E5664'],
    tree: ['#070C24', '#0A122D', '#0F1A37', '#152540', '#213348', '#38434F', '#5A5257'],
    lake: '#36397A', glint: ['#66599A', '#B06A80', '#E39A7E'], window: '#FFD27A', hutWall: ['#120E28', '#2A1C38', '#3B2742', '#56364A', '#6E4650'], hutRoof: ['#1A1636', '#2E2448', '#46325A', '#8F5A72'],
    grass: ['#070C22', '#0A142B', '#0F1F35', '#152C3E', '#1F3B47', '#2F4C4F', '#475E57', '#6A6F61', '#97806F'],
    stem: ['#081026', '#0E1C31', '#19303E', '#2C484A', '#4C6256', '#85806C'],
    pod: ['#12203A', '#223A44', '#40584F', '#6E7A5E', '#A89C78'],
    red: ['#25071F', '#3E0B25', '#5C112B', '#7C1A2E', '#9C2632', '#BB3637', '#D45045', '#E3735C', '#EF997C', '#F8C4A4'],
    gold: ['#3C1B26', '#602F2A', '#8A4A28', '#B36B2E', '#D38F3D', '#E5AA58', '#F1C582', '#FAE0B0'],
    blotch: ['#0C061A', '#170920', '#280D28', '#3E142C'], blotchGold: ['#43202A', '#693628', '#935428', '#B87838'],
    anther: ['#100B22', '#221736', '#4C4268', '#AC93A0'], antherGold: ['#693628', '#A0622C', '#DDA050', '#F6D8A0'],
    white: ['#3A4478', '#56609A', '#8088BC', '#B6B6DA', '#E2DCEC'], blue: ['#1C2560', '#2C387E', '#44529E', '#6A78C0', '#9CA6DC'],
  },
};

const LIGHT = norm([.62, .55, .52]);

// ------------------------------------------------------------------ sky and clouds
function sky(cv, L, C) {
  const r = ramp(C.sky, L.stars ? 36 : 26), gx = L.W * L.glow;
  for (let y = 0; y < L.hor + 40; y++) for (let x = 0; x < L.W; x++) {
    const dx = (x - gx) / L.W, f = y / L.hor;
    let t = f - dx * dx * .22 * f + (fbm(x / 150, y / 16, 3, 40) - .5) * .05;
    cv.shade(x, y, r, t, .8);
  }
}
function stars(cv, L, C) {
  const R = rng(77), tint = ['#8E96CC', '#B9BFE6', '#E4E4F6', '#FFF3DF'].map(hex);
  for (let i = 0; i < L.stars; i++) {
    const x = R() * L.W | 0, y = (R() ** 1.5 * L.hor * .8) | 0, side = Math.abs(x / L.W - .5) * 2, k = R(), fade = 1 - y / (L.hor * .85), b = k * (.55 + side * .5) * fade;
    if (side < .68) { cv.set(x, y, mixC(cv.get(x, y), hex('#6A73B2'), .5 + .4 * fade * k)); continue; }        // quiet behind the words
    cv.set(x, y, mixC(cv.get(x, y), tint[Math.min(3, b * 4.6 | 0)], clamp(.35 + b)));
    if (b > .62) for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) cv.set(x + a, y + c, mixC(cv.get(x + a, y + c), tint[1], .4));
  }
  const [mx, my, r] = L.moon; for (let y = -r - 3; y <= r + 3; y++) for (let x = -r - 3; x <= r + 3; x++) { const d = Math.hypot(x, y), e = Math.hypot(x + r * .42, y + r * .3); if (d <= r && e > r * .93) cv.set(mx + x, my + y, hex(e > r * 1.12 ? '#FFF1D6' : '#F2D3BC')); else if (d <= r) cv.veil(mx + x, my + y, hex('#5A5F9C'), .22, 6, .5); }
}
function cloud(cv, L, C, c) {
  const R = rng(c.seed), S = [];
  const add = (x, y, z, r, g, pn) => S.push({ x, y, z, r, g, pn });
  for (const [lx, ly, r] of c.lobes) {
    const X = c.x + lx, Y = c.base + ly; add(X, Y, 0, r, 0, null);
    for (let i = 0; i < r * .55; i++) {                                                        // billows across the front, so no lobe stays a bare ball
      const a = R() * 6.283, e = R.range(.35, 1.5), d = [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)], q = r * R.range(.16, .36), k = r * (1.02 - q / r * .62); add(X + d[0] * k, Y - d[1] * k, d[2] * k, q, 1, d);
    }
    const n1 = Math.round(9 + r * .32);
    for (let i = 0; i < n1; i++) {
      const a = R.range(-.35, Math.PI + .35), e = R.range(0, 1.1), d = [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)], q = r * R.range(.26, .46), k = r * R.range(.72, .9);
      const px = X + d[0] * k, py = Y - d[1] * k, pz = d[2] * k; add(px, py, pz, q, 1, d);
      const n2 = Math.round(3 + q * .4);
      for (let j = 0; j < n2; j++) { const a2 = R.range(-.4, Math.PI + .4), e2 = R.range(-.1, 1.1), b = [Math.cos(a2) * Math.cos(e2), Math.sin(a2) * Math.cos(e2), Math.sin(e2)], q2 = q * R.range(.28, .5); add(px + b[0] * q * .82, py - b[1] * q * .82, pz + b[2] * q * .82, q2, 2, norm([d[0] + b[0], d[1] + b[1], d[2] + b[2]])); }
    }
  }
  let x0 = 1e9, x1 = -1e9, y0 = 1e9; for (const s of S) { x0 = Math.min(x0, s.x - s.r); x1 = Math.max(x1, s.x + s.r); y0 = Math.min(y0, s.y - s.r); }
  x0 = Math.floor(x0) - 2; x1 = Math.ceil(x1) + 2; y0 = Math.floor(y0) - 2; const w = x1 - x0, h = c.base + 22 - y0;
  const Z = new Float32Array(w * h).fill(-1e6), N = new Float32Array(w * h * 3);
  for (const s of S) for (let y = Math.floor(s.y - s.r); y <= s.y + s.r; y++) for (let x = Math.floor(s.x - s.r); x <= s.x + s.r; x++) {
    const dx = (x - s.x) / s.r, dy = (y - s.y) / s.r, d = dx * dx + dy * dy; if (d > 1) continue; const X = x - x0, Y = y - y0; if (y > c.base + (fbm(x / 17, 1, 3, c.seed + 4) - .5) * 9 || X < 0 || Y < 0 || X >= w || Y >= h) continue;
    const nz = Math.sqrt(1 - d), z = s.z + nz * s.r, i = Y * w + X; if (z <= Z[i]) continue; Z[i] = z;
    let n = [dx, -dy, nz]; if (s.pn) { const k = s.g === 2 ? .42 : .3; n = norm([n[0] * (1 - k) + s.pn[0] * k, n[1] * (1 - k) + s.pn[1] * k, n[2] * (1 - k) + s.pn[2] * k]); }
    N[i * 3] = n[0]; N[i * 3 + 1] = n[1]; N[i * 3 + 2] = n[2];
  }
  const T = new Float32Array(w * h).fill(-1); let SH = new Float32Array(w * h).fill(1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (Z[i] < -1e5) continue;
    let sh = 1; for (let k = 2 + (x * 7 + y * 3) % 3; k < 44; k += 2) { const X = Math.round(x + LIGHT[0] * k * 1.1), Y = Math.round(y - LIGHT[1] * k * 1.1); if (X < 0 || Y < 0 || X >= w || Y >= h) break; const over = Z[Y * w + X] - (Z[i] + LIGHT[2] * k * 1.1); if (over > 0) sh = Math.min(sh, 1 - clamp(over / 14)); }
    SH[i] = sh;
  }
  for (const [ax, ay] of [[1, 0], [0, 1], [1, 0], [0, 1]]) { const o = new Float32Array(w * h).fill(1); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (Z[y * w + x] < -1e5) continue; let a = 0, m = 0; for (let k = -4; k <= 4; k++) { const X = x + ax * k, Y = y + ay * k; if (X < 0 || Y < 0 || X >= w || Y >= h || Z[Y * w + X] < -1e5) continue; a += SH[Y * w + X]; m++; } o[y * w + x] = a / m; } SH = o; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (Z[i] < -1e5) continue; const sh = SH[i];
    const l = Math.max(0, N[i * 3] * LIGHT[0] + N[i * 3 + 1] * LIGHT[1] + N[i * 3 + 2] * LIGHT[2]);
    const up = N[i * 3 + 1] * .5 + .5, v = (y + y0 - (c.base - 70)) / 80;
    T[i] = .06 + .22 * up + .76 * l ** 1.15 * lerp(.42, 1, sh) - .1 * smooth(0, 1, v) - .14 * smooth(c.base - 12, c.base, y + y0);
  }
  const r = ramp(C.cloud, 11);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (T[i] < 0) continue;
    let a = 0, m = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { if (Math.abs(dx) + Math.abs(dy) > 3) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = T[Y * w + X]; if (q < 0) continue; const k = dx || dy ? (Math.abs(dx) + Math.abs(dy) > 1 ? .35 : 1) : 5; a += q * k; m += k; }
    const Y = y + y0, X = x + x0, col = r[level(a / m, r.length, X, Y, .5)];
    const fade = (c.melt ?? .55) * smooth(c.base - 16, c.base + 4, Y + (fbm(X / 30, Y / 5, 3, c.seed) - .5) * 24);     // base melts into the air
    if (fade >= .99) continue; if (fade <= .02) cv.set(X, Y, col); else { const u = cv.get(X, Y), q = level(fade, 7, X, Y, 1) / 6; if (q < 1) cv.set(X, Y, q ? mixC(col, u, q) : col); }
  }
}

// ------------------------------------------------------------------ mountains: real height fields seen from the side
function ridge(cv, L, C, g) {
  const D = 190, W = L.W, R = rng(g.seed), P = g.peaks.map(([x, h, w]) => ({ x, h, w, z: 112 + R.range(-14, 14), a: R() * 6.28, b: R() * 6.28 }));
  const H = (x, z) => {
    const wx = (fbm(x / 46, z / 46, 3, g.seed) - .5) * 34, wz = (fbm(x / 46, z / 46, 3, g.seed + 50) - .5) * 34; let m = 0;
    for (const p of P) { const dx = x + wx * .7 - p.x, dz = z + wz - p.z, d = Math.hypot(dx, dz * 1.15); if (d > p.w * 1.6) continue; const a = Math.atan2(dz, dx), e = 1 + .2 * Math.abs(Math.sin(a * 1.5 + p.a)) + .13 * Math.abs(Math.sin(a * 3.5 + p.b)); const v = p.h * Math.max(0, 1 - d / (p.w * e)) ** 1.12; if (v > m) m = v; }
    m *= smooth(-6, 66, z); return m + (ridged(x / 44 + wx / 60, z / 44, 5, g.seed + 9) - .42) * (4 + m * .27) * g.rough + (fbm(x / 9, z / 9, 2, g.seed + 3) - .5) * 2.4 * g.rough;
  };
  const step = .75, top = Math.max(...P.map(p => p.h)), rock = C.rock, snow = C.snow, wood = C.wood;
  const Tm = new Float32Array(W * L.H).fill(-1), Hm = new Float32Array(W * L.H), Sm = new Float32Array(W * L.H), line = new Float32Array(W).fill(g.base);
  for (let x = 0; x < W; x++) {
    let fill = g.base;
    for (let z = 0; z < D; z += step) {
      const h = H(x, z), y = Math.round(g.base - h - z * .06); if (y >= fill) continue;
      const e = 1.4, hx = (H(x + e, z) - H(x - e, z)) / (2 * e), hz = (H(x, z + e) - H(x, z - e)) / (2 * e), n = norm([-hx * 1.5, 1, hz * 1.5 * -1 * -1]);
      const l = Math.max(0, (-hx * 1.7 * .74 + .42 + hz * 1.3 * .34) / Math.hypot(hx * 1.7, 1, hz * 1.3));
      for (; fill > y; fill--) if (fill - 1 >= 0 && fill - 1 < L.H) { const i = (fill - 1) * W + x; Tm[i] = clamp(l * 1.15 - .03); Hm[i] = h; Sm[i] = Math.hypot(hx, hz); }
    }
    line[x] = fill;
  }
  for (let y = 0; y < L.H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (Tm[i] < 0) continue;
    const q = [Tm[i]]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + b) * W + x + a; if (x + a >= 0 && x + a < W && Tm[j] >= 0) q.push(Tm[j]); } q.sort((a, b) => a - b); const t = q[q.length >> 1];
    const hh = g.base - y, isSnow = hh > top * g.snow + (noise(x / 13, y / 9, g.seed) - .5) * top * .3 + Sm[i] * 16 - 12;
    const c = g.tone === 'mid' ? wood[level(t * .95, wood.length, x, y, .4)] : isSnow ? snow[level(t * 1.12 + .04, snow.length, x, y, .4)] : rock[level(t * .95, rock.length, x, y, .4)];
    const air = clamp(g.mist + (1 - g.mist) * .85 * (1 - smooth(0, top * .52, hh)) ** 1.5 + (fbm(x / 60, y / 8, 3, 77) - .5) * .12);
    const hz = mixC(hex(C.haze), hex(C.warm), level(clamp(1 - Math.abs(x - W * L.glow) / (W * .55)), 7, x, y, 1) / 6 * .85);
    cv.set(x, y, mixC(c, hz, level(air, 9, x, y, .6) / 8));
  }
  if (g.trees) {
    const R2 = rng(g.seed + 5), list = []; for (let i = 0; i < W * 9; i++) { const x = R2() * W | 0, y = line[x] + R2() ** 1.3 * (g.base - 4 - line[x]); if (g.base - line[x] < 7 || fbm(x / 26, y / 9, 3, g.seed + 6) < .47) continue; list.push([x, y]); }
    list.sort((a, b) => a[1] - b[1]);
    const rs = Array.from({ length: 9 }, (_, k) => C.tree.map(c => mixC(c, hex(C.haze), k / 8)));
    for (const [x, y] of list) { const air = clamp(g.mist + (1 - g.mist) * .85 * (1 - smooth(0, top * .52, g.base - y)) ** 1.5); conifer(cv, rs[Math.round(air * 8)], x, y + 1, g.trees * R2.range(.7, 1.3), R2() * 1e6 | 0, .04 + (Tm[Math.round(y) * W + x] - .5) * .25); }
  }
  return line;
}

function mistBand(cv, L, C, y0, h, a, seed) {
  for (let y = Math.floor(y0 - h * 2); y < y0 + h * 2; y++) for (let x = 0; x < L.W; x++) { const w = Math.exp(-(((y - y0 - (fbm(x / 90, 3, 3, seed) - .5) * h * 1.4) / h) ** 2)); cv.veil(x, y, mixC(hex(C.haze), hex(C.warm), level(clamp(1 - Math.abs(x - L.W * L.glow) / (L.W * .55)), 7, x, y, 1) / 6), w * a * lerp(.45, 1.2, fbm(x / 50, y / 5, 3, seed + 1)), 6, .9); }
}

// ------------------------------------------------------------------ lake, shores, hut
function lake(cv, L, C, yEnd) {
  const src = cv.clone(), T = L.lakeTop, lk = hex(C.lake), gl = C.glint.map(hex), gx = L.W * L.glow;
  for (let y = T; y < yEnd; y++) {
    const p = (y - T) / 70;
    for (let x = 0; x < L.W; x++) {
      const rip = (noise(x / (7 + p * 16), y * .75, 60) - .5) * (1.5 + p * 9), sy = T - 1 - (y - T) * 1.25 + (noise(x / (12 + p * 20), y * .6, 61) - .5) * p * 14;
      let c = src.get(x + rip, sy); c = mixC(c, lk, clamp(Math.round((.12 + p * .4) * 8) / 8));
      const n = noise(x / (10 + p * 34), y * .82, 62) , near = Math.exp(-(((x - gx) / (34 + p * 60)) ** 2));
      if (n > .8 - near * .33) c = mixC(c, gl[near > .55 && n > .72 ? 2 : near > .2 ? 1 : 0], near > .3 ? .8 : .45); else if (n < .2) c = mixC(c, C.rock[1], .18);
      cv.set(x, y, c);
    }
  }
}
function shores(cv, L, C) {
  const T = L.lakeTop, W = L.W, R = rng(L.shore.seed), tr = C.tree;
  const bank = (x, side) => { const [e, h] = L.shore[side], d = side === 'left' ? (e - x) / e : (x - e) / (W - e); return d <= 0 ? 0 : h * d ** .8 + (fbm(x / 22, 2, 3, 8) - .5) * 7 * Math.min(1, d * 5); };
  for (const side of ['left', 'right']) {
    const a = side === 'left' ? 0 : L.shore.right[0], b = side === 'left' ? L.shore.left[0] : W, list = [];
    for (let x = a; x < b; x++) { const h = bank(x, side); for (let y = Math.round(T - h); y <= T + 1; y++) cv.shade(x, y, tr, .5 + (fbm(x / 10, y / 3, 3, 9) - .5) * .8 - (T - y < 1.5 ? .4 : 0), .4); }
    for (let i = 0; i < (b - a) * .95; i++) { const x = R.range(a, b), h = bank(x, side), f = R(); if (h < 3 || (L.hut && Math.abs(x - L.hut[0]) < 14)) continue; list.push([x, T - h * f - 1, (8 + h * .34) * R.range(.7, 1.35) * (.8 + .4 * (1 - f)), f]); }
    list.sort((p, q) => p[1] - q[1]).forEach(([x, y, h, f]) => conifer(cv, tr, x, y, h, R() * 1e6 | 0, -.04 - f * .02));
  }
}
const HUT = [
  '...c.............',
  '...c.34444444444.',
  '..c0333233323332.',
  '..0322332233223322',
  '.03222322232223222',
  '0111111111111111110',
  '.ABCDDDDDDDDDDDD',
  '.BACEwwEEEooEEED',
  '.ABCDwwDDDooDDDD',
  '.BACEEEEEEooEEED',
  '.AAABBBBBBAABBBB'];
function hut(cv, C, x, y) {
  HUT.forEach((row, j) => [...row].forEach((c, i) => { if (c === '.') return; const k = c === 'c' ? C.hutWall[1] : c === 'w' ? hex(C.window || '#FFE2A0') : c === 'o' ? C.hutWall[0] : c >= 'A' ? C.hutWall['ABCDE'.indexOf(c)] : C.hutRoof[Math.min(3, Math.max(0, c - 1))]; cv.set(x - 9 + i, y - 10 + j, k); }));
}

// ------------------------------------------------------------------ meadow
function meadow(cv, L, C, flowers) {
  const { W, H } = L, G = L.ground, R = rng(L.seed), g = C.grass, cx = W / 2;
  const top = x => { const u = Math.abs(x - cx) / cx; return G.mid - G.side * u ** G.pow + (fbm(x / 60, 1, 3, 14) - .5) * 16; };
  const patch = (x, y) => (fbm(x / 95, y / 20, 3, 15) - .5) * 1.25 + (x / W - .4) * .1;
  const near = L.near ?? 1, depth = (x, y) => clamp((y - top(x)) / (H - G.mid + G.side)) * near;
  for (let x = 0; x < W; x++) for (let y = Math.max(0, Math.round(top(x))); y < H; y++) { const s = depth(x, y); cv.shade(x, y, g, .56 - s * .42 + patch(x, y) * .45, .5); }
  const items = [];
  const blade = (x, y, len, lean, w, t, d, dither = .3) => stroke(cv, g, [x, y, x + lean * .1, y - len * .4, x + lean * .45, y - len * .8, x + lean, y - len * (1 - .1 * Math.abs(lean / len))], w, w * .9, { t0: t - .15, t1: t + .28 + (1 - d) * .1, round: w > 1.7 ? .13 : 0, mid: .3, dither });
  for (let i = 0; i < W * 2.6; i++) {                                                        // tufts of grass, back to front
    const x = R.range(-8, W + 8), s = i < W * .85 ? R() * .1 : R() ** 1.2, y = top(x) + s * (H + 30 - top(x)), d = depth(x, y), n = 5 + Math.round(d * 5 + R() * 3), wind = (fbm(x / 80, y / 40, 2, 18) - .42) * 1.1, spread = 2 + d * 13;
    const tone = .46 - d * .27 + (d < .05 ? .1 : 0) + patch(x, y) * .55 + R.range(-.1, .1);
    if (y < H + 20) items.push([y, () => { for (let k = 0; k < n; k++) { const q = n > 1 ? k / (n - 1) * 2 - 1 : 0, len = (4 + d * 46) * R.range(.62, 1.1) * (1 - .25 * q * q); blade(x + q * spread, y + R.range(-1, 1), len, len * (q * .3 + wind * .6 + R.range(-.1, .1)), .9 + d * 3 * R.range(.5, 1), tone + q * .07 + R.range(-.05, .05), d); } }]);
  }
  for (const [n, k0, k1] of [[W / 9, H + 6, H + 11], [W / 12, H + 14, H + 24]]) for (let i = 0; i < n; i++) {   // long broad blades framing the sides
    const u = (R() < .5 ? -1 : 1) * R() ** .55, x = cx + u * (cx + 6), a = Math.abs(u), len = (22 + 62 * a ** 1.6) * R.range(.7, 1.15) * (k1 > H + 12 ? .5 : 1) * near, w = (2.4 + 2.6 * a) * R.range(.8, 1.15), t = R.range(.12, .34) + (k1 > H + 12 ? -.06 : .08);
    items.push([R.range(k0, k1), () => blade(x, H + 6, len, len * R.range(-.38, .42), w, t, .8, .4)]);
  }
  const red5 = [1, 2, 4, 5, 7].map(i => C.red[i]), gold5 = [1, 2, 3, 4, 6].map(i => C.gold[i]);
  for (let i = 0; i < W * (L.drift ?? .95); i++) {                                                         // drifts of distant flowers
    const x = R.range(0, W), s = R() ** 1.5 * .6, y = top(x) + 1 + s * (H - top(x)), d = depth(x, y), q = noise(x / 34, y / 13, 23); if (q < .5) continue;
    const k = R(), size = d < .05 ? 0 : d < .15 ? 1 : d < .3 ? 2 : 3, kind = k < .7 ? red5 : k < .8 ? gold5 : k < .91 ? C.white : C.blue, sz = kind === red5 || kind === gold5 ? size : Math.min(size, 1), f = R() < .5, lift = 2 + d * 22;
    items.push([y + 3 + d * 34, () => { stroke(cv, C.stem, [x, y + 2, x, y - lift * .3, x, y - lift * .6, x, y - lift], 1, 1, { t0: .3, t1: .6, round: 0 }); tiny(cv, kind, kind === red5 ? C.red[0] : kind === gold5 ? C.gold[1] : C.gold[4], x, y - lift, sz, f); }]);
  }
  for (const f of flowers) items.push([f.g ? f.g + 16 : H + 22, () => plant(cv, L, C, f)]);
  items.sort((a, b) => a[0] - b[0]).forEach(i => i[1]());
}
function plant(cv, L, C, f) {
  const gy = Math.min(f.g ?? L.H + 12, L.H + 14), x0 = f.x + (f.dx ?? 0), w = Math.max(1.2, f.r * .1);
  if (f.leaf) f.leaf.forEach(([dx, dy, a, l], i) => leaf(cv, C.stem, f.x + dx, f.y + dy, a, l, f.seed * 3 + i, .3));
  if (f.k === 'daisy') { stem(cv, C, x0, gy, f.x, f.y, Math.max(1, f.r * .14), f.seed, false); return daisy(cv, C, f.x, f.y, f.r, f.seed); }
  if (f.k === 'bud') return bud(cv, C, x0, gy, f.x, f.y, f.r, f.seed);
  if (f.k === 'pod') return seedpod(cv, C, x0, gy, f.x, f.y, f.r, f.seed);
  if (f.k === 'leaf') return leaf(cv, C.stem, f.x, f.y, f.a, f.r, f.seed, f.t ?? .4);
  stem(cv, C, x0, gy, f.x - (f.axis?.[0] ?? 0) * f.r * .3, f.y + f.r * .15, w, f.seed);
  poppy(cv, C, { ...f, colour: f.c || 'red' });
}

// ------------------------------------------------------------------ hero flowers, placed by hand
DAY.flowers = [
  // left bed
  { x: 142, y: 344, r: 8.5, k: 'bud', seed: 106, dx: -16 },
  { x: 194, y: 374, r: 6.5, k: 'pod', seed: 107, dx: -10 },
  { x: 62, y: 372, r: 47, axis: [.42, .46, .78], roll: .5, open: .86, seed: 101, dx: 14, leaf: [[10, 118, 2.3, 60], [14, 112, .7, 56]] },
  { x: 158, y: 412, r: 31, axis: [.3, .86, .42], roll: .2, open: .6, seed: 102, dx: -12, leaf: [[-10, 78, .9, 44], [-14, 80, 2.2, 40]] },
  { x: 8, y: 444, r: 35, axis: [.5, .35, .8], roll: 1.1, open: .9, seed: 103 },
  { x: 100, y: 446, r: 27, axis: [.12, .6, .79], roll: .8, open: .85, seed: 104, c: 'gold' },
  { x: 214, y: 444, r: 20, axis: [.45, .5, .72], roll: .1, open: .8, seed: 105, g: 499 },
  { x: 262, y: 462, r: 13, axis: [.2, .7, .66], open: .75, seed: 108, g: 502 },
  { x: 240, y: 414, r: 10, axis: [.4, .5, .7], open: .8, seed: 109, g: 458 },
  { x: 286, y: 432, r: 7.5, axis: [-.2, .7, .6], open: .7, seed: 110, g: 466 },
  { x: 180, y: 460, r: 10, k: 'daisy', seed: 111 }, { x: 158, y: 466, r: 8, k: 'daisy', seed: 112 }, { x: 238, y: 474, r: 8.5, k: 'daisy', seed: 113 },
  // right bed
  { x: 652, y: 352, r: 8, k: 'pod', seed: 206, dx: 10 },
  { x: 594, y: 388, r: 7, k: 'bud', seed: 207, dx: 12 },
  { x: 732, y: 376, r: 50, axis: [-.36, .44, .82], roll: .3, open: .9, seed: 201, dx: -10, leaf: [[-8, 118, 2.4, 58], [-4, 112, .8, 60]] },
  { x: 636, y: 424, r: 30, axis: [-.62, .7, .16], roll: .6, open: .5, seed: 202, dx: 16, leaf: [[12, 74, 1.0, 40], [10, 76, 2.3, 42]] },
  { x: 790, y: 450, r: 37, axis: [-.45, .3, .84], roll: .7, open: .88, seed: 203 },
  { x: 684, y: 446, r: 19, axis: [-.3, .62, .72], roll: 1.3, open: .8, seed: 204, c: 'gold' },
  { x: 712, y: 472, r: 14, axis: [.25, .75, .6], roll: .4, open: .7, seed: 214, c: 'gold' },
  { x: 586, y: 450, r: 18, axis: [-.4, .5, .74], roll: .4, open: .82, seed: 205, g: 501 },
  { x: 540, y: 466, r: 12, axis: [.2, .8, .5], open: .7, seed: 208, g: 503 },
  { x: 556, y: 420, r: 9.5, axis: [-.4, .5, .7], open: .8, seed: 209, g: 460, c: 'gold' },
  { x: 508, y: 436, r: 7, axis: [.3, .6, .7], open: .75, seed: 210, g: 466 },
  { x: 620, y: 462, r: 10, k: 'daisy', seed: 211 }, { x: 644, y: 466, r: 8, k: 'daisy', seed: 212 }, { x: 562, y: 476, r: 8.5, k: 'daisy', seed: 213 },
];

// ------------------------------------------------------------------ paint
export function paint(name) {
  const L = LAYOUT[name], raw = PAL[L.pal || 'day'], C = {};
  for (const k in raw) C[k] = Array.isArray(raw[k]) && typeof raw[k][0] === 'string' && !['glint'].includes(k) ? raw[k].map(hex) : raw[k];
  C.cloud = raw.cloud; const cv = new Canvas(L.W, L.H);
  sky(cv, L, C);
  if (L.stars) stars(cv, L, C);
  (L.small || []).forEach(c => cloud(cv, L, C, c));
  L.clouds.forEach(c => cloud(cv, L, C, c));
  L.ridges.forEach((g, i) => { ridge(cv, L, C, g); });
  mistBand(cv, L, C, L.lakeTop - 10, 9, .75, 90);
  shores(cv, L, C);
  mistBand(cv, L, C, L.lakeTop - 2, 3, .5, 95);
  hut(cv, C, ...L.hut);
  lake(cv, L, C, Math.min(L.H, L.ground.mid + 14));
  meadow(cv, L, C, L.flowers);
  limitPalette(cv, 220);
  return cv;
}
if (process.argv[1]?.endsWith('scene.mjs')) {
  const [, , name = 'day', out = '.'] = process.argv, cv = paint(name);
  savePNG(path.join(out, name + '.png'), cv, { scale: 3, outW: name === 'dusk' ? 2000 : undefined });
}
export { savePNG };
