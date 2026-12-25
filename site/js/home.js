// The demo desktop. The columns follow the app's own rules, drawn with a few pretend windows.
// Every frame only writes transforms. A window's box takes its larger size before a move, and its final size after.
const desk = document.querySelector('.desk'), strip = desk.querySelector('.strip');
const moves = document.querySelector('.moves'), captions = [...document.querySelectorAll('.captions p')];
const appName = document.querySelector('#app'), say = document.querySelector('.say');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const GAP = 14, TAB = 38, MOVE = 580, THIRD = 1 / 3;
const GRIDS = {
  2: [[0, 0, .5, 1], [.5, 0, .5, 1]],
  3: [[0, 0, THIRD, 1], [THIRD, 0, THIRD, 1], [2 * THIRD, 0, THIRD, 1]],
  '2+1': [[0, 0, .5, .5], [0, .5, .5, .5], [.5, 0, .5, 1]],
  '1+2': [[0, 0, .5, 1], [.5, 0, .5, .5], [.5, .5, .5, .5]],
  4: [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]],
};
const [NOTES, WEB, CODE, CHAT, MUSIC] = [0, 1, 2, 3, 4];

const wins = [...strip.children].map(el => {
  const c = el.querySelector('.c'), box = cls => Object.assign(document.createElement('div'), { className: cls });
  // Each corner of a moving edge needs its own rounded clip: right, then bottom, then both.
  const nest = (outer, inner) => { const e = [box('clip'), box('clip'), box('clip')]; outer.append(e[0]); e[0].append(e[1]); e[1].append(e[2]); e[2].append(inner); return e; };
  const shade = box('shade'), ring = box('ring'), a = box('a'), clips = [nest(ring, box('rim')), nest(a, c)];
  el.append(shade, ring, a);
  // Some contents stay centred or right-aligned while the edge moves.
  const keep = [...c.querySelectorAll('[data-keep]')].map(k => ({ k, half: k.dataset.keep === 'centre', of: k.dataset.keep === 'centre' ? k : k.parentNode, wide: 0 }));
  return { el, shade, clips, c, keep, page: el.querySelector('.page'), name: el.dataset.name, now: null, from: null, to: null };
});
const tabbar = document.createElement('div');
tabbar.className = 'tabbar'; tabbar.setAttribute('aria-hidden', 'true');
strip.append(tabbar); desk.classList.add('live');

let W = 0, H = 0, small = false;
let cols = [], focus = 1, scroll = 0, grid = null, shown = [];

const column = (ids, ratio, more) => ({ wins: ids, ratio, active: 0, tabbed: false, back: null, ...more });
const view = () => W - 2 * GAP;
const ratios = () => small ? [.5, .7, .86, 1] : [.25, THIRD, .5, 2 * THIRD, .75, 1];
const width = c => Math.round((view() + GAP) * c.ratio - GAP);
const offsets = () => { let x = 0; return cols.map(c => { const o = x; x += width(c) + GAP; return o; }); };
const top = c => c.wins[c.active];
const current = () => top(cols[focus]);
const clampScroll = s => { const total = cols.reduce((n, c) => n + width(c) + GAP, -GAP); return total <= view() ? (total - view()) / 2 : Math.min(Math.max(s, 0), total - view()); };
const centre = () => { scroll = clampScroll(offsets()[focus] - (view() - width(cols[focus])) / 2); };

function setup(spec, on) {
  const narrow = small ? .86 : THIRD, wide = small ? .86 : .5;
  const pair = more => [column([NOTES], narrow), column([WEB], wide), column([CODE], wide), column([CHAT, MUSIC], narrow, more)];
  cols = spec === 'pair' ? pair({ active: 0 }) : spec === 'tabs' ? pair({ tabbed: true }) :
    [column([NOTES], narrow), column([WEB], wide), column([CODE], wide), column([CHAT], narrow), column([MUSIC], narrow)];
  grid = null; shown = []; focus = on; centre();
}

// Where everything should be

function targets() {
  const h = H - 2 * GAP, out = [];
  let bar = null;
  if (grid) {
    const gw = view() + GAP, gh = h + GAP;
    GRIDS[grid].forEach(([x, y, w, t], i) => {
      if (shown[i] != null) out[shown[i]] = { x: GAP + Math.round(gw * x), y: GAP + Math.round(gh * y), w: Math.round(gw * w - GAP), h: Math.round(gh * t - GAP) };
    });
    const order = cols.flatMap(c => c.wins), first = order.indexOf(shown[0]);
    order.forEach((id, i) => { if (!out[id]) { const w = width(cols.find(c => c.wins.includes(id))); out[id] = { x: i < first ? -w - 40 : W + 40, y: GAP, w, h }; } });
    return { out, bar };
  }
  const x = offsets();
  cols.forEach((c, i) => {
    const w = width(c), left = Math.round(GAP + x[i] - scroll);
    if (c.tabbed) {
      bar = { x: left, w, c };
      for (const id of c.wins) out[id] = { x: left, y: GAP + TAB, w, h: h - TAB };
    } else {
      const each = (h + GAP) / c.wins.length;
      c.wins.forEach((id, r) => { out[id] = { x: left, y: GAP + Math.round(r * each), w, h: Math.round(each - GAP) }; });
    }
  });
  return { out, bar };
}

// Moving things there

const mix = (a, b, t) => a + (b - a) * t;
const inOut = t => t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
const out3 = t => 1 - (1 - t) ** 3;
let raf = 0;

function box(w, wide, tall) {
  if (w.lw === wide && w.lh === tall) return;
  w.lw = wide; w.lh = tall;
  w.el.style.width = wide + 'px'; w.el.style.height = tall + 'px';
  for (const k of w.keep) k.wide = k.of.offsetWidth;
  w.kept = null;
}
function paint(w) {
  const { x, y, w: wide, h: tall } = w.now, dx = w.lw - wide, dy = w.lh - tall;
  w.el.style.transform = `translate3d(${x}px,${y}px,0)`;
  if (wide !== w.kept) {
    w.kept = wide;
    for (const { k, half, wide: own } of w.keep) k.style.transform = `translate3d(${Math.max(0, wide - own) * (half ? .5 : 1)}px,0,0)`;
  }
  if (dx === w.dx && dy === w.dy) return;
  w.dx = dx; w.dy = dy;
  for (const [right, bottom, both] of w.clips) {
    right.style.transform = both.style.transform = dx || dy ? `translate3d(${-dx}px,0,0)` : '';
    bottom.style.transform = dx || dy ? `translate3d(${dx}px,${-dy}px,0)` : '';
  }
  w.c.style.transform = dx || dy ? `translate3d(${dx}px,${dy}px,0)` : '';
  w.shade.style.transform = dx || dy ? `scale(${wide / w.lw},${tall / w.lh})` : '';
}
const tab = { now: null, from: null, to: null };
const paintTab = () => { tabbar.style.transform = `translate3d(${tab.now}px,${GAP}px,0)`; };

function render(ms = MOVE, ease = inOut) {
  const { out, bar } = targets(), on = current();
  cancelAnimationFrame(raf);
  if (calm.matches || !wins[0].now) ms = 0;

  wins.forEach((w, id) => {
    w.to = out[id]; w.from = ms ? { ...w.now } : w.to;
    const c = cols.find(c => c.wins.includes(id)), under = !grid && c.tabbed && top(c) !== id;
    w.el.classList.toggle('on', id === on);
    w.el.style.zIndex = id === on ? 3 : under ? 1 : 2;
    // A paragraph that has to wrap differently fades while the edge passes it.
    if (w.page) { const own = w.keep[0].max ||= parseFloat(getComputedStyle(strip).fontSize) * 42; w.el.classList.toggle('flow', ms > 0 && Math.min(w.from.w, own) !== Math.min(w.to.w, own)); }
    box(w, Math.max(w.from.w, w.to.w), Math.max(w.from.h, w.to.h));
  });
  appName.textContent = wins[on].name;
  tabbar.classList.toggle('on', !!bar);
  if (bar) {
    if (tabbar.dataset.of !== bar.c.wins.join()) {
      tabbar.dataset.of = bar.c.wins.join();
      tabbar.replaceChildren(...bar.c.wins.map(id => Object.assign(document.createElement('button'), { type: 'button', tabIndex: -1, textContent: wins[id].name })));
    }
    [...tabbar.children].forEach((b, i) => b.classList.toggle('on', i === bar.c.active));
    tabbar.style.width = bar.w + 'px';
    tab.from = ms && tab.now != null && tab.live ? tab.now : bar.x; tab.to = bar.x;
  }
  tab.live = !!bar;

  let start = 0;
  const frame = time => {
    start ||= time;
    const t = ms ? Math.min(1, (time - start) / ms) : 1, e = ease(t);
    for (const w of wins) {
      w.now = t === 1 ? w.to : { x: mix(w.from.x, w.to.x, e), y: mix(w.from.y, w.to.y, e), w: mix(w.from.w, w.to.w, e), h: mix(w.from.h, w.to.h, e) };
      if (t === 1) box(w, w.to.w, w.to.h);
      paint(w);
    }
    if (t === 1) wins[WEB].el.classList.remove('flow');
    if (tab.live) { tab.now = mix(tab.from, tab.to, e); paintTab(); }
    if (t < 1) raf = requestAnimationFrame(frame);
  };
  ms ? raf = requestAnimationFrame(frame) : frame(1);
}

// What the visitor can do

const go = i => { if (i >= 0 && i < cols.length) { focus = i; centre(); } };
function stack() {
  const c = cols[focus];
  if (grid || !focus || c.wins.length > 1) return;
  const left = cols[focus - 1];
  left.wins.push(...c.wins); left.active = left.wins.length - 1;
  cols.splice(focus, 1); go(focus - 1);
}
function unstack() {
  const c = cols[focus];
  if (grid || c.wins.length < 2) return;
  const id = c.wins.splice(c.active, 1)[0];
  c.active = Math.max(0, c.active - 1); if (c.wins.length < 2) c.tabbed = false;
  cols.splice(focus + 1, 0, column([id], c.ratio)); go(focus + 1);
}
const tabs = () => { const c = cols[focus]; if (!grid && c.wins.length > 1) c.tabbed = !c.tabbed; };
const setWidth = r => { cols[focus].ratio = r; centre(); };
function step(d) {
  if (grid) leave();
  const list = ratios(), c = cols[focus], i = list.findIndex(r => Math.abs(r - c.ratio) < .01);
  const near = i < 0 ? list.findIndex(r => r > c.ratio) - (d > 0 ? 1 : 0) : i;
  setWidth(list[(near + d + list.length) % list.length]);
}
function full() {
  if (grid) leave();
  const c = cols[focus];
  if (c.ratio === 1 && c.back) { setWidth(c.back); c.back = null; } else if (c.ratio !== 1) { c.back = c.ratio; setWidth(1); }
}
const layKey = document.querySelector('[data-for="layouts"] kbd:last-child');
function lay(name) {
  layKey.textContent = { '1+2': '→' }[name] || name;
  const order = cols.flatMap(c => c.wins), n = GRIDS[name].length;
  const at = Math.max(0, Math.min(order.indexOf(grid ? shown[0] : current()), order.length - n));
  grid = name; shown = order.slice(at, at + n);
  if (!shown.includes(current())) pick(shown[0]);
}
const leave = () => { layKey.textContent = '\\'; grid = null; shown = []; centre(); };
function pick(id) {
  const i = cols.findIndex(c => c.wins.includes(id));
  cols[i].active = cols[i].wins.indexOf(id); focus = i;
  if (!grid) centre();
}
function arrow(dx, dy) {
  if (grid) {
    const cells = GRIDS[grid], me = cells[shown.indexOf(current())], mid = c => [c[0] + c[2] / 2, c[1] + c[3] / 2], [mx, my] = mid(me);
    const best = cells.map((c, i) => { const [x, y] = mid(c), along = dx ? (x - mx) * dx : (y - my) * dy, off = dx ? Math.abs(y - my) : Math.abs(x - mx); return { i, along, off }; })
      .filter(o => o.along > .1 && (dx || o.off < .1)).sort((a, b) => a.along + a.off - b.along - b.off)[0];
    if (best) pick(shown[best.i]);
  } else if (dx) go(focus + dx);
  else { const c = cols[focus], r = c.active + dy; if (r >= 0 && r < c.wins.length) c.active = r; }
}

// The five moves. Each is a starting point and a few steps.

const MOVES = {
  slide: [() => setup('row', WEB), () => go(2), () => go(3), () => go(4), () => go(2)],
  widths: [() => setup('row', WEB), () => setWidth(small ? 1 : 2 * THIRD), () => setWidth(small ? .5 : 1), () => setWidth(small ? .7 : THIRD), () => setWidth(small ? .86 : .5)],
  stack: [() => setup('row', MUSIC), stack, unstack, stack],
  tabs: [() => setup('pair', 3), tabs, () => arrow(0, 1), () => arrow(0, -1)],
  layouts: [() => setup('row', WEB), () => lay('2'), () => lay('1+2'), () => lay('4'), leave],
};
const NAMES = Object.keys(MOVES);
let move = 'slide', at = 0, timer = 0, auto = !calm.matches, visible = false;

function show(name) {
  move = name;
  const i = NAMES.indexOf(name);
  moves.style.setProperty('--at', i);
  moves.querySelectorAll('button').forEach((b, n) => b.setAttribute('aria-pressed', n === i));
  captions.forEach(c => c.classList.toggle('on', c.dataset.for === name));
}
function tick() {
  if (++at >= MOVES[move].length) {
    if (!auto) return;
    show(NAMES[(NAMES.indexOf(move) + 1) % NAMES.length]); at = 0;
  }
  MOVES[move][at](); render();
  next();
}
function next() { clearTimeout(timer); if (visible && !document.hidden) timer = setTimeout(tick, auto ? 2400 : 1500); }
function stop() { auto = false; clearTimeout(timer); timer = 0; at = 99; }
function tell() { say.textContent = `${wins[current()].name} has focus.`; }

moves.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  stop(); show(b.dataset.move); visible = true;
  at = 0; MOVES[move][0]();
  // With Reduce Motion there is no little show, so go straight to the result.
  if (calm.matches) { MOVES[move][1](); render(0); at = 99; return; }
  render(); clearTimeout(timer); timer = setTimeout(tick, 750);
});

// Drag, scroll, click and keys

let hold = null, settling = 0;
function slideTo(s, ms) { scroll = s; render(ms, out3); }
function settle(push) {
  const x = offsets(), goal = scroll + push, mid = i => clampScroll(x[i] - (view() - width(cols[i])) / 2);
  const near = cols.map((_, i) => i).sort((a, b) => Math.abs(mid(a) - goal) - Math.abs(mid(b) - goal) || Math.abs(a - focus) - Math.abs(b - focus))[0];
  if (focus !== near) { focus = near; tell(); }
  centre(); render(MOVE, out3);
}
const rubber = s => { const c = clampScroll(s); return c + (s - c) * .3; };

desk.addEventListener('pointerdown', e => {
  if (e.button) return;
  stop();
  hold = { id: e.pointerId, x: e.clientX, from: scroll, moved: false, v: 0, lx: e.clientX, lt: e.timeStamp, hit: e.target };
});
desk.addEventListener('pointermove', e => {
  if (!hold || e.pointerId !== hold.id) return;
  const dx = e.clientX - hold.x;
  if (!hold.moved) {
    if (Math.abs(dx) < 5 || grid) return;
    hold.moved = true; hold.x = e.clientX; desk.setPointerCapture(e.pointerId); desk.classList.add('held'); return;
  }
  const dt = Math.max(1, e.timeStamp - hold.lt);
  hold.v = mix(hold.v, (hold.lx - e.clientX) / dt, .4); hold.lx = e.clientX; hold.lt = e.timeStamp;
  slideTo(rubber(hold.from - dx), 0);
});
desk.addEventListener('pointerup', e => {
  if (!hold || e.pointerId !== hold.id) return;
  const h = hold; hold = null; desk.classList.remove('held');
  if (h.moved) return settle(e.timeStamp - h.lt < 80 ? Math.max(-W / 3, Math.min(W / 3, h.v * 260)) : 0);
  const t = h.hit.closest('.tabbar button'), w = h.hit.closest('.win');
  if (t) pick(cols.find(c => c.tabbed).wins[[...tabbar.children].indexOf(t)]);
  else if (w) pick(wins.findIndex(x => x.el === w));
  else return;
  render(); tell();
});
desk.addEventListener('pointercancel', () => { if (hold?.moved) settle(0); hold = null; desk.classList.remove('held'); });

desk.addEventListener('wheel', e => {
  const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
  if (Math.abs(dx) <= Math.abs(e.shiftKey ? 0 : e.deltaY) || e.ctrlKey) return;
  e.preventDefault(); stop();
  if (grid) return;
  slideTo(rubber(scroll + dx * (e.deltaMode ? 24 : 1)), 0);
  clearTimeout(settling); settling = setTimeout(() => settle(0), 130);
}, { passive: false });

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
desk.addEventListener('keydown', e => {
  const a = ARROWS[e.code];
  if (a) { if (e.metaKey) return; arrow(...a); }
  else if (e.ctrlKey && e.altKey && !e.metaKey) {
    const act = { KeyR: () => step(e.shiftKey ? -1 : 1), KeyF: full, KeyS: e.shiftKey ? unstack : stack, KeyT: tabs }[e.code];
    if (!act) return;
    show({ KeyS: 'stack', KeyT: 'tabs' }[e.code] || 'widths'); act();
  } else if (e.ctrlKey && e.metaKey) {
    if (e.code === 'Backslash') { if (grid) leave(); } else if (/^Digit[234]$/.test(e.code)) lay(e.code[5]); else return;
    show('layouts');
  } else return;
  e.preventDefault(); stop(); render(); tell();
});
desk.addEventListener('focus', () => { if (desk.matches(':focus-visible')) stop(); });

// Sizes, and only running while someone can see it

function measure() {
  const w = strip.clientWidth, h = strip.clientHeight;
  if (!w || (w === W && h === H)) return;
  const was = small; W = w; H = h; small = W < 620;
  if (was !== small || !cols.length) { setup('row', WEB); at = 0; if (move !== 'slide') show('slide'); }
  if (!grid) centre();
  wins[WEB].keep[0].max = 0;
  render(0);
}
measure();
new ResizeObserver(measure).observe(strip);
new IntersectionObserver(seen => {
  visible = seen.at(-1).isIntersecting; if (visible && at < 99) next(); else clearTimeout(timer);
}, { threshold: .45 }).observe(desk);
document.addEventListener('visibilitychange', () => { if (visible && at < 99) next(); });
calm.addEventListener('change', () => { if (calm.matches) stop(); });
