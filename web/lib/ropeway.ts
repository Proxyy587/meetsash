// The cable car line on the home page: a loop of cabins on one cable. The scene is its own control: drag the line, point at the
// cable to hang another cabin, use the lights on a cabin to close it or open one beside it. Scrolling and the pointer push it too.
// It keeps the rule Sash is built on. When a cabin joins, the others step aside and keep their width.
import { calm } from "./pane";
import { asset } from "./site";

export const KINDS = { a: 196, b: 326, c: 164, d: 262, e: 412, f: 228 } as const;
export type Kind = keyof typeof KINDS;
/** The drawing around each cabin, in points: 24 of air on every side, and the grip 25 below the top. */
const AIR = 48, TALL = 270, GRIP = 25, SPACE = 40, GLIDE = 24;
const FEWEST = 4, MOST = 14;

interface Cabin { kind: Kind; el: HTMLElement; open: number; speed: number; goal: number; fall: number; fallen: number; swing: number; turn: number; wind: number; /** Seconds until it leaves the clouds. */ late: number }
export interface Parts { root: HTMLElement; row: HTMLElement; cable: SVGSVGElement; layers: { el: HTMLElement; pace: number; drift: number }[]; pylons: HTMLElement[]; /** The hook that shows where the next cabin will hang. */ hook: HTMLElement }
export interface Setup { scene: "day" | "dusk"; start: Kind[]; /** How far down the cable hangs, from 0 to 1. */ hang: number; /** On narrow screens, how far above the bottom the cable stays, in points. */ low?: number; pylons: [number, number]; /** Windows come and go by themselves until someone takes over. */ alone?: boolean }

const mod = (a: number, b: number) => ((a % b) + b) % b;

export function ropeway(p: Parts, set: Setup) {
  const still = calm(), cabins: Cabin[] = [], off = new AbortController(), o = { signal: off.signal };
  let W = 0, H = 0, u = 1, y0 = 0, cam = 0, pace = still ? 0 : 420, was = pace, space = SPACE, raf = 0, last = 0, time = 0, seen = true, aim: number | null = null, next = 0, rest = 2.2, opened = 0, over: Cabin | null = null, at: number | null = null, scrolled = scrollY;
  let hold: { id: number; x: number; from: number; moved: number; at: number; hit: HTMLElement | null } | null = null;

  const wide = (c: Cabin) => (KINDS[c.kind] + space) * u * c.open;
  const loop = () => Math.max(1, cabins.reduce((n, c) => n + wide(c), 0));
  const most = () => (412 + AIR) * u;
  /** The cable sags between its two pylons and beyond them. */
  const cableAt = (x: number) => { const a = set.pylons[0] * W, span = Math.max(1, (set.pylons[1] - set.pylons[0]) * W), t = mod(x - a, span) / span; return y0 + 4 * Math.min(30, span * 0.03) * t * (1 - t); };

  const add = (kind: Kind, at: number, open: number) => {
    const el = document.createElement("div"), img = new Image();
    el.className = "group/cabin pointer-events-none absolute top-0 left-0 will-change-transform"; el.style.width = `${KINDS[kind] + AIR}px`; el.style.height = `${TALL}px`; el.style.transformOrigin = "0 0";
    img.src = asset(`/scene/${set.scene}-${kind}.webp`); img.alt = ""; img.draggable = false; img.decoding = "sync"; img.className = "pointer-events-none block size-full select-none";
    const hit = document.createElement("span");
    hit.className = "pointer-events-auto absolute cursor-grab rounded-[22px]"; hit.dataset.cabin = ""; hit.style.cssText = `left:${AIR / 2}px;top:98px;width:${KINDS[kind]}px;height:150px`;
    // The lights work as they do on a window. Their signs show when you point at the cabin.
    hit.innerHTML = [["close", 23, "M2.6 2.6l4.8 4.8M7.4 2.6 2.6 7.4"], ["open", 53, "M5 1.8v6.4M1.8 5h6.4"]].map(([k, x, d]) => `<span data-light="${k}" class="absolute grid size-[26px] -translate-1/2 cursor-pointer place-items-center pointer-coarse:hidden" style="left:${x}px;top:15.5px"><svg viewBox="0 0 10 10" class="size-[13px] opacity-0 transition-[opacity,scale] duration-150 group-hover/cabin:opacity-100 [span:hover>&]:scale-140" fill="none" stroke="#2a2140" stroke-width="1.9" stroke-linecap="round"><path d="${d}"/></svg></span>`).join("");
    el.append(img, hit); p.row.append(el);
    const c: Cabin = { kind, el, open, speed: 0, goal: 1, fall: open ? 0 : H - y0, fallen: 0, swing: 0, turn: 0, wind: Math.random() * 6, late: 0 };
    cabins.splice(at, 0, c);
    return c;
  };

  const place = () => {
    const L = loop(), m = most(); let x = 0;
    for (const c of cabins) {
      const w = (KINDS[c.kind] + AIR) * u, left = mod(x - cam + m, L) - m - (AIR / 2) * u, mid = left + w / 2;
      x += wide(c);
      const hidden = left > W + 40 || left + w < -40;
      c.el.style.visibility = hidden ? "hidden" : "";
      if (!hidden) c.el.style.transform = `translate3d(${mid.toFixed(2)}px,${(cableAt(mid) + c.fall).toFixed(2)}px,0) rotate(${(c.swing + (still ? 0 : Math.sin(time * 1.1 + c.wind) * 0.35)).toFixed(3)}deg) scale(${u}) translate(-50%,${-GRIP}px)`;
    }
    for (const l of p.layers) {
      const t = l.el.offsetWidth - W;
      l.el.style.transform = `translate3d(${-mod(cam * l.pace + time * l.drift, Math.max(1, t)).toFixed(2)}px,0,0)`;
    }
  };

  const measure = () => {
    W = p.root.offsetWidth; H = p.root.offsetHeight; u = Math.max(0.56, Math.min(1.12, (H / 900) * 0.95)) * (W < 640 ? 0.86 : 1); y0 = W < 768 && set.low ? H - set.low : H * set.hang;
    const s = p.cable, d: string[] = [];
    s.setAttribute("viewBox", `0 0 ${W} ${H}`);
    for (let x = -8; x <= W + 8; x += 8) d.push(`${x} ${cableAt(x).toFixed(1)}`);
    s.querySelectorAll("path").forEach(q => q.setAttribute("d", `M${d.join("L")}`));
    p.pylons.forEach((q, i) => { q.style.width = `${230 * u}px`; q.style.visibility = ""; q.style.transform = `translate(${set.pylons[i] * W - 115 * u}px,${y0 - 32 * u}px)`; });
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
        if (!c.goal && c.open < 0.01) { c.el.remove(); cabins.splice(i, 1); continue; }
      }
      if (c.late > 0) { if (c.late < 60) c.late -= dt; continue; }
      const to = c.goal ? 0 : (H - y0) * 1.15; // Cabins come up out of the clouds, and go back into them.
      c.fallen += ((to - c.fall) * (c.goal ? 95 : 40) - c.fallen * 17) * dt; c.fall += c.fallen * dt; if (c.goal && c.fall < 0) { c.turn -= c.fallen * 0.05; c.fall = 0; c.fallen = 0; }
    }
    if (!hold) {
      if (aim !== null) { const gap = aim - cam; pace = gap * 4.6; if (Math.abs(gap) < 1) { aim = null; pace = 0; } }
      else pace += ((still ? 0 : GLIDE) - pace) * (1 - Math.exp(-dt * (Math.abs(pace) > 400 ? 1.9 : 1.5)));
      cam += pace * dt;
    }
    const pull = Math.max(-5200, Math.min(5200, (pace - was) / Math.max(dt, 0.008))); was = pace;
    for (const c of cabins) { c.turn += (-c.swing * 26 - c.turn * 1.9 + pull * 0.024) * dt; c.swing = Math.max(-19, Math.min(19, c.swing + c.turn * dt)); }
    if (set.alone && !still && !hold && !over && at === null && (rest -= dt) < 0) { rest = 5; if (opened++ % 3 === 2 || count() > 8) shut(nearest(W * 0.72)); else openAt(W * (opened % 2 ? 0.5 : 0.34)); }
    place();
    if (at !== null) p.hook.style.transform = `translate3d(${at}px,${cableAt(at)}px,0)`;
    raf = seen && (!still || hold || aim !== null || cabins.some(c => c.open !== c.goal || Math.abs(c.fall) > 0.5) || Math.abs(pace) > 1) ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => { if (!raf && seen) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  /** Where the middle of each cabin is on the screen. */
  const mids = () => { const L = loop(), m = most(); let x = 0; return cabins.map(c => { const mid = mod(x - cam + m, L) - m + wide(c) / 2; x += wide(c); return mid; }); };
  const nearest = (x = W / 2) => { const xs = mids(); let best = 0, far = Infinity; cabins.forEach((c, i) => { const d = Math.abs(xs[i] - x); if (c.goal && d < far) { far = d; best = i; } }); return cabins[best]; };
  const count = () => cabins.filter(c => c.goal).length;
  const ORDER: Kind[] = ["f", "c", "d", "a", "b", "c", "e"];
  /** Hangs a cabin at a place on the screen, between the two that are there. */
  const openAt = (x: number) => {
    if (count() >= MOST) return;
    aim = null;
    const xs = mids(); let i = 0, near = Infinity;
    xs.forEach((v, k) => { if (v <= x && x - v < near) { near = x - v; i = k; } });
    const taken = [-1, 0, 1, 2].map(k => cabins[mod(i + k, cabins.length)].kind);
    while (taken.includes(ORDER[next % ORDER.length])) next++;
    const c = add(ORDER[next++ % ORDER.length], i + 1, 0);
    if (still) { c.open = 1; c.fall = 0; }
    wake();
  };
  const shut = (c: Cabin) => { aim = null; c.goal = 0; if (still) c.open = 0.001; if (over === c) over = null; if (count() < FEWEST) setTimeout(() => openAt(W / 2), 450); wake(); };
  const push = (by: number) => { aim = null; if (still) cam += by * 0.4; else pace += by; wake(); };

  const which = (t: EventTarget | null) => { const h = (t as Element | null)?.closest?.<HTMLElement>("[data-cabin]"); return (h && cabins.find(c => c.el === h.parentElement)) || null; };
  const hook = (x: number | null) => { at = x; p.root.toggleAttribute("data-hook", x !== null); if (x !== null) { p.hook.style.transform = `translate3d(${x}px,${cableAt(x)}px,0)`; wake(); } };
  const down = (e: PointerEvent) => { if (e.button || (e.target as Element).closest("a,button")) return; aim = null; rest = 14; hold = { id: e.pointerId, x: e.clientX, from: cam, moved: 0, at: e.timeStamp, hit: e.target as HTMLElement }; pace = 0; };
  const move = (e: PointerEvent) => {
    if (!hold && e.pointerType === "mouse") {
      const b = p.root.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, d = y - cableAt(x), c = which(e.target);
      over = c;
      hook(!c && d > -70 && d < 236 * u && count() < MOST ? x : null);
      // The pointer moves the air, so cabins it brushes past start to swing.
      if (d > -20 && d < 240 * u) { const xs = mids(); cabins.forEach((q, i) => { const near = 1 - Math.abs(xs[i] - x) / (KINDS[q.kind] * u * 0.5 + 60); if (near > 0) q.turn -= Math.max(-60, Math.min(60, e.movementX)) * 0.17 * near; }); wake(); }
      return;
    }
    if (e.pointerId !== hold?.id) return;
    const dx = e.clientX - hold.x; hold.moved = Math.max(hold.moved, Math.abs(dx));
    if (hold.moved > 4 && !("held" in p.root.dataset)) { hook(null); p.root.dataset.held = ""; p.root.setPointerCapture(e.pointerId); }
    const to = hold.from - dx, dt = Math.max(4, e.timeStamp - hold.at) / 1000; hold.at = e.timeStamp;
    pace = pace * 0.6 + ((to - cam) / dt) * 0.4; cam = to; wake();
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== hold?.id) return;
    const h = hold; hold = null; delete p.root.dataset.held;
    if (e.timeStamp - h.at > 90) pace = 0;
    pace = Math.max(-3200, Math.min(3200, pace));
    if (h.moved > 4) return wake();
    const c = which(h.hit), light = h.hit?.closest<HTMLElement>("[data-light]")?.dataset.light, r0 = p.root.getBoundingClientRect(), x = e.clientX - r0.left, d = e.clientY - r0.top - cableAt(x);
    if (c && light === "close") return shut(c);
    if (c && light === "open") return openAt(mids()[cabins.indexOf(c)] + 1);
    if (!c && d > -70 && d < 236 * u) { hook(null); return openAt(x); }
    if (c) { const b = c.el.getBoundingClientRect(), r = p.root.getBoundingClientRect(); aim = cam + b.left + b.width / 2 - r.left - W / 2; }
    wake();
  };
  const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); aim = null; cam += e.deltaX; pace = pace * 0.7 + e.deltaX * 60 * 0.3; wake(); };
  const leave = () => { over = null; hook(null); };
  const scroll = () => { const d = scrollY - scrolled; scrolled = scrollY; if (seen && !hold && !still) { aim = null; pace = Math.max(-1500, Math.min(1500, pace + d * 1.1)); wake(); } };
  const press = (e: KeyboardEvent) => {
    const by = { ArrowRight: 700, ArrowLeft: -700 }[e.key]; rest = 14;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (by) { e.preventDefault(); push(by); } else if (e.key === "+" || e.key === "=" || e.key === "Enter") { e.preventDefault(); openAt(W / 2); } else if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); shut(nearest()); }
  };
  p.root.addEventListener("pointerleave", leave, o); p.root.addEventListener("keydown", press, o); addEventListener("scroll", scroll, { ...o, passive: true });
  p.root.addEventListener("pointerdown", down, o); p.root.addEventListener("pointermove", move, o); p.root.addEventListener("pointerup", up, o); p.root.addEventListener("pointercancel", up, o);
  p.root.addEventListener("wheel", wheel, { ...o, passive: false });

  // The first cabins wait in the clouds until enter() is called.
  measure(); set.start.forEach((k, i) => { const c = add(k, i, 1); if (!still) { c.fall = (H - y0) * 1.15; c.late = 60; } });
  p.root.style.setProperty("--drop", `${H - y0 + 60}px`);
  const enter = () => { rest = 6; const xs = mids(), order = cabins.map((_, i) => i).sort((a, b) => xs[a] - xs[b]); cabins.forEach((c, i) => { if (c.late) { c.fall = (H - y0) * 1.15; c.late = 1.15 + order.indexOf(i) * 0.09; } }); wake(); };
  const fit = new ResizeObserver(() => { measure(); place(); wake(); }); fit.observe(p.root);
  const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); else { cancelAnimationFrame(raf); raf = 0; } }); view.observe(p.root);
  place(); wake();
  return { enter, stop: () => { off.abort(); fit.disconnect(); view.disconnect(); cancelAnimationFrame(raf); cabins.forEach(c => { c.el.remove(); }); } };
}
