// The cable car line on the home page: a loop of cabins on one cable, moved by hand or left to glide.
// It keeps the rule Sash is built on. When a cabin joins, the others step aside and keep their width.
import { calm } from "./pane";
import { asset } from "./site";

export const KINDS = { a: 196, b: 326, c: 164, d: 262, e: 412, f: 228 } as const;
export type Kind = keyof typeof KINDS;
/** The drawing around each cabin, in points: 24 of air on every side, and the grip 25 below the top. */
const AIR = 48, TALL = 270, GRIP = 25, SPACE = 40, GLIDE = 24;
export const FEWEST = 5, MOST = 12;

interface Cabin { kind: Kind; el: HTMLElement; block: HTMLElement | null; open: number; speed: number; goal: number; fall: number; fallen: number; swing: number; turn: number; wind: number }
export interface Parts { root: HTMLElement; row: HTMLElement; cable: SVGSVGElement; layers: { el: HTMLElement; pace: number; drift: number }[]; pylons: HTMLElement[]; map?: HTMLElement | null; count?: (n: number) => void }
export interface Setup { scene: "day" | "dusk"; start: Kind[]; /** How far down the cable hangs, from 0 to 1. */ hang: number; pylons: [number, number] }

const mod = (a: number, b: number) => ((a % b) + b) % b;

export function ropeway(p: Parts, set: Setup) {
  const still = calm(), cabins: Cabin[] = [], off = new AbortController(), o = { signal: off.signal };
  let W = 0, H = 0, u = 1, y0 = 0, cam = 0, pace = still ? 0 : 1500, was = pace, space = SPACE, mapW = 0, raf = 0, last = 0, time = 0, seen = true, aim: number | null = null, next = 0;
  let hold: { id: number; x: number; from: number; moved: number; at: number; hit: HTMLElement | null } | null = null;

  const wide = (c: Cabin) => (KINDS[c.kind] + space) * u * c.open;
  const loop = () => Math.max(1, cabins.reduce((n, c) => n + wide(c), 0));
  const most = () => (412 + AIR) * u;
  /** The cable sags between its two pylons and beyond them. */
  const cableAt = (x: number) => { const a = set.pylons[0] * W, span = Math.max(1, (set.pylons[1] - set.pylons[0]) * W), t = mod(x - a, span) / span; return y0 + 4 * Math.min(30, span * 0.03) * t * (1 - t); };

  const add = (kind: Kind, at: number, open: number) => {
    const el = document.createElement("div"), img = new Image();
    el.className = "absolute top-0 left-0 cursor-grab will-change-transform"; el.style.width = `${KINDS[kind] + AIR}px`; el.style.height = `${TALL}px`; el.style.transformOrigin = "0 0";
    img.src = asset(`/scene/${set.scene}-${kind}.webp`); img.alt = ""; img.draggable = false; img.decoding = "async"; img.className = "pointer-events-none block size-full select-none";
    el.append(img); p.row.append(el);
    let block: HTMLElement | null = null;
    if (p.map) { block = document.createElement("span"); block.className = "absolute inset-y-0 left-0 rounded-[3px] bg-ink/25"; p.map.prepend(block); }
    const c: Cabin = { kind, el, block, open, speed: 0, goal: 1, fall: open ? 0 : -H * 0.75, fallen: 0, swing: 0, turn: 0, wind: Math.random() * 6 };
    cabins.splice(at, 0, c);
    return c;
  };

  const place = () => {
    const L = loop(), m = most(), s = mapW / L; let x = 0;
    for (const c of cabins) {
      const w = (KINDS[c.kind] + AIR) * u, left = mod(x - cam + m, L) - m - (AIR / 2) * u, mid = left + w / 2;
      if (c.block) {
        const at = mod(x + wide(c) / 2 - cam - W / 2 + L / 2, L) * s, b = Math.max(0, wide(c) * s - 3);
        c.block.style.width = `${b.toFixed(2)}px`; c.block.style.transform = `translate3d(${(at - b / 2).toFixed(2)}px,0,0)`;
      }
      x += wide(c);
      const hidden = left > W + 40 || left + w < -40;
      c.el.style.visibility = hidden ? "hidden" : "";
      if (!hidden) c.el.style.transform = `translate3d(${mid.toFixed(2)}px,${(cableAt(mid) + c.fall).toFixed(2)}px,0) rotate(${(c.swing + (still ? 0 : Math.sin(time * 1.1 + c.wind) * 0.35)).toFixed(3)}deg) scale(${u}) translate(-50%,${-GRIP}px)`;
    }
    const v = p.map?.querySelector<HTMLElement>("[data-view]"); if (v) v.style.width = `${Math.min(1, W / L) * 100}%`;
    for (const l of p.layers) {
      const t = l.el.offsetWidth - W;
      l.el.style.transform = `translate3d(${-mod(cam * l.pace + time * l.drift, Math.max(1, t)).toFixed(2)}px,0,0)`;
    }
  };

  const measure = () => {
    mapW = p.map?.offsetWidth ?? 0; W = p.root.offsetWidth; H = p.root.offsetHeight; u = Math.max(0.56, Math.min(1.12, (H / 900) * 0.95)) * (W < 640 ? 0.86 : 1); y0 = H * set.hang;
    const s = p.cable, d: string[] = [];
    s.setAttribute("viewBox", `0 0 ${W} ${H}`);
    for (let x = -8; x <= W + 8; x += 8) d.push(`${x} ${cableAt(x).toFixed(1)}`);
    s.querySelectorAll("path").forEach(q => q.setAttribute("d", `M${d.join("L")}`));
    p.pylons.forEach((q, i) => { q.style.width = `${230 * u}px`; q.style.transform = `translate(${set.pylons[i] * W - 115 * u}px,${y0 - 32 * u}px)`; });
  };

  const frame = (t: number) => {
    const dt = Math.min(0.034, (t - last) / 1000 || 0.016); last = t; time += dt;
    // Few cabins on a wide screen stand further apart, so the loop never shows its seam.
    const full = cabins.reduce((n, c) => n + KINDS[c.kind] * c.goal, 0), room = Math.max(SPACE, ((W + most() + 60) / u - full) / Math.max(1, cabins.filter(c => c.goal).length));
    space += (room - space) * Math.min(1, dt * 6);
    for (let i = cabins.length - 1; i >= 0; i--) {
      const c = cabins[i];
      if (c.open !== c.goal) {
        const before = wide(c); c.speed += ((c.goal - c.open) * 120 - c.speed * 21) * dt; c.open += c.speed * dt;
        if (Math.abs(c.goal - c.open) < 0.002 && Math.abs(c.speed) < 0.02) { c.open = c.goal; c.speed = 0; }
        c.open = Math.max(0, c.open); cam += (wide(c) - before) / 2;
        if (!c.goal && c.open < 0.01) { c.el.remove(); c.block?.remove(); cabins.splice(i, 1); continue; }
      }
      const to = c.goal ? 0 : -H;
      c.fallen += ((to - c.fall) * (c.goal ? 95 : 40) - c.fallen * 17) * dt; c.fall += c.fallen * dt; if (c.goal && c.fall > 0) { c.turn += c.fallen * 0.05; c.fall = 0; c.fallen = 0; }
    }
    if (!hold) {
      if (aim !== null) { const gap = aim - cam; pace = gap * 4.6; if (Math.abs(gap) < 1) { aim = null; pace = 0; } }
      else pace += ((still ? 0 : GLIDE) - pace) * (1 - Math.exp(-dt * (Math.abs(pace) > 400 ? 1.9 : 1.5)));
      cam += pace * dt;
    }
    const pull = Math.max(-5200, Math.min(5200, (pace - was) / Math.max(dt, 0.008))); was = pace;
    for (const c of cabins) { c.turn += (-c.swing * 26 - c.turn * 1.9 + pull * 0.024) * dt; c.swing = Math.max(-19, Math.min(19, c.swing + c.turn * dt)); }
    place();
    raf = seen && (!still || hold || aim !== null || cabins.some(c => c.open !== c.goal || Math.abs(c.fall) > 0.5) || Math.abs(pace) > 1) ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => { if (!raf && seen) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  const nearest = () => {
    const L = loop(), m = most(); let x = 0, best = 0, far = Infinity;
    cabins.forEach((c, i) => { const mid = mod(x - cam + m, L) - m + wide(c) / 2; x += wide(c); if (c.goal && Math.abs(mid - W / 2) < far) { far = Math.abs(mid - W / 2); best = i; } });
    return best;
  };
  const tell = () => p.count?.(cabins.filter(c => c.goal).length);
  const ORDER: Kind[] = ["f", "c", "d", "a", "b", "c", "e"];
  const open = () => { if (cabins.filter(c => c.goal).length >= MOST) return; aim = null; const i = nearest(), near = [-1, 0, 1, 2].map(k => cabins[mod(i + k, cabins.length)].kind);
    while (near.includes(ORDER[next % ORDER.length])) next++;
    const c = add(ORDER[next++ % ORDER.length], i + 1, 0); if (still) { c.open = 1; c.fall = 0; } tell(); wake(); };
  const close = () => { if (cabins.filter(c => c.goal).length <= FEWEST) return; aim = null; const c = cabins[nearest()]; c.goal = 0; if (still) c.open = 0.001; tell(); wake(); };
  const push = (by: number) => { aim = null; if (still) cam += by * 0.4; else pace += by; wake(); };

  const down = (e: PointerEvent) => { if (e.button || (e.target as Element).closest("a,button")) return; aim = null; hold = { id: e.pointerId, x: e.clientX, from: cam, moved: 0, at: e.timeStamp, hit: (e.target as HTMLElement).closest<HTMLElement>("[class*=cursor-grab]") }; pace = 0; };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== hold?.id) return;
    const dx = e.clientX - hold.x; hold.moved = Math.max(hold.moved, Math.abs(dx));
    if (hold.moved > 4 && !p.root.dataset.held) { p.root.dataset.held = ""; p.root.setPointerCapture(e.pointerId); }
    const to = hold.from - dx, dt = Math.max(4, e.timeStamp - hold.at) / 1000; hold.at = e.timeStamp;
    pace = pace * 0.6 + ((to - cam) / dt) * 0.4; cam = to; wake();
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== hold?.id) return;
    const h = hold; hold = null; delete p.root.dataset.held;
    if (e.timeStamp - h.at > 90) pace = 0;
    pace = Math.max(-3200, Math.min(3200, pace));
    const c = h.moved < 5 && cabins.find(q => q.el === h.hit);
    if (c) { const b = c.el.getBoundingClientRect(), r = p.root.getBoundingClientRect(); aim = cam + b.left + b.width / 2 - r.left - W / 2; }
    wake();
  };
  const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); aim = null; cam += e.deltaX; pace = pace * 0.7 + e.deltaX * 60 * 0.3; wake(); };
  p.root.addEventListener("pointerdown", down, o); p.root.addEventListener("pointermove", move, o); p.root.addEventListener("pointerup", up, o); p.root.addEventListener("pointercancel", up, o);
  p.root.addEventListener("wheel", wheel, { ...o, passive: false });

  measure(); set.start.forEach((k, i) => add(k, i, 1)); tell();
  const fit = new ResizeObserver(() => { measure(); place(); wake(); }); fit.observe(p.root);
  const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); else { cancelAnimationFrame(raf); raf = 0; } }); view.observe(p.root);
  place(); wake();
  return { open, close, push, stop: () => { off.abort(); fit.disconnect(); view.disconnect(); cancelAnimationFrame(raf); cabins.forEach(c => { c.el.remove(); c.block?.remove(); }); } };
}
