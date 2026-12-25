// Prints the lowest WCAG contrast inside each text area. Usage: node contrast.mjs
import { paint } from './scene.mjs';
import { lum, hex } from './lib.mjs';
const test = (name, ink, [x0, x1, y0, y1]) => { const cv = paint(name), t = lum(hex(ink)); let lo = 99, at; for (let y = Math.floor(cv.h * y0); y < cv.h * y1; y++) for (let x = Math.floor(cv.w * x0); x < cv.w * x1; x++) { const l = lum(cv.get(x, y)), c = (Math.max(l, t) + .05) / (Math.min(l, t) + .05); if (c < lo) { lo = c; at = [x, y]; } } console.log(name, ink, [x0, x1, y0, y1].join(' '), lo.toFixed(2), at); };
test('day', '#10131A', [.2, .8, .08, .55]); test('day', '#10131A', [0, 1, 0, .4]);
test('small', '#10131A', [0, 1, 0, .4]); test('small', '#10131A', [.2, .8, .08, .5]);
test('dusk', '#FFFFFF', [.2, .8, 0, .6]); 
