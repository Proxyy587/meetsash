// The three steps as a cable car ride. The row of cabins waits at a stop until its step is done, then climbs to the next one, and after the third it runs.
import { calm } from "./pane";

const WIDE = [196, 164, 262, 326, 228, 412], AIR = 48, GRIP = 25, SPACE = 40;
export const STOPS = [1 / 6, 1 / 2, 5 / 6];
export interface RideParts { stage: HTMLElement; world: HTMLElement; cable: SVGSVGElement; cabins: HTMLElement[]; pylons: HTMLElement[]; pieces: HTMLElement[]; clouds: HTMLElement; hand: HTMLElement; list: HTMLElement }

export function ride(p: RideParts) {
  const still = calm(), off = new AbortController(), o = { signal: off.signal };
  let W = 0, H = 0, L = 0, u = 0.62, x = -260, pace = 0, swing = 0, turn = 0, cam = 0, step = 0, raf = 0, last = 0, seen = false, quiet = 0, timers: number[] = [];
  const goal = () => (step < 3 ? STOPS[step] * L : Infinity), later = (f: () => void, ms: number) => { timers.push(window.setTimeout(f, ms)); };
  /** The cable climbs from left to right and sags between the towers. */
  const at = (v: number) => { const t = v / L, k = (((t * 3) % 1) + 1) % 1; return H * (0.37 - 0.24 * t) + Math.min(12, L * 0.01) * 4 * k * (1 - k); };
  const lean = (v: number) => (L > W ? v - W / 2 : 0);

  const measure = () => {
    W = p.stage.clientWidth; H = p.stage.clientHeight; L = W < 900 ? Math.max(W * 3, 1080) : W; u = Math.min(0.66, H / 800); p.world.style.width = `${L}px`;
    const d = Array.from({ length: 161 }, (_, i) => { const v = (L * (i - 20)) / 120; return `${i ? "L" : "M"}${v.toFixed(1)} ${at(v).toFixed(1)}`; }).join("");
    p.cable.setAttribute("viewBox", `0 0 ${L} ${H}`); p.cable.style.width = `${L}px`; p.cable.querySelectorAll("path").forEach(q => q.setAttribute("d", d));
    p.pylons.forEach((q, i) => { const v = (L * (i + 1)) / 3; q.style.width = `${230 * u}px`; q.style.transform = `translate(${v - 115 * u}px,${at(v) - 32 * u}px)`; q.style.visibility = ""; });
    p.pieces.forEach((q, i) => { q.style.left = `${STOPS[i] * L}px`; q.style.top = `${at(STOPS[i] * L) + 226 * u + 22}px`; });
    if (still) { x = STOPS[2] * L; cam = lean(x); }
    draw();
  };
  const draw = () => {
    let v = x;
    p.cabins.forEach((c, i) => {
      if (i) v -= ((WIDE[i - 1] + WIDE[i]) / 2 + SPACE) * u;
      const out = v < cam - 200 || v > cam + W + 200; c.style.visibility = out ? "hidden" : "";
      if (!out) c.style.transform = `translate3d(${v.toFixed(1)}px,${at(v).toFixed(1)}px,0) rotate(${(swing * (1 - i * 0.07)).toFixed(2)}deg) scale(${u}) translate(-50%,${-GRIP}px)`;
    });
    p.world.style.transform = `translate3d(${(-cam).toFixed(1)}px,0,0)`; p.clouds.style.transform = `translate3d(${(-cam * 0.35).toFixed(1)}px,0,0)`;
  };
  const frame = (t: number) => {
    const dt = Math.min(0.034, (t - last) / 1000 || 0.016), was = pace; last = t;
    if (step < 3) { pace += ((goal() - x) * 9 - pace * 6) * dt; if (Math.abs(goal() - x) < 0.3 && Math.abs(pace) < 1) { x = goal(); pace = 0; } } else pace += (380 - pace) * (1 - Math.exp(-dt * 1.7));
    x += pace * dt;
    turn += (-swing * 28 - turn * 2.2 + ((pace - was) / Math.max(dt, 0.008)) * 0.032) * dt; swing = Math.max(-14, Math.min(14, swing + turn * dt));
    if (Math.abs(swing) + Math.abs(turn) < 0.03) swing = turn = 0;
    const to = lean(step < 3 ? goal() : STOPS[2] * L); cam += (to - cam) * (1 - Math.exp(-dt * 3.4)); if (Math.abs(to - cam) < 0.3) cam = to;
    if (step === 3 && x > L + 1240 * u + 260) again();
    draw(); raf = seen && (pace || swing || cam !== to) ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => { if (!raf && seen && !still) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  const show = () => { p.list.dataset.step = String(step); [...p.list.children].forEach((l, i) => { (l as HTMLElement).toggleAttribute("data-done", step > i); (l as HTMLElement).toggleAttribute("data-now", step === i); }); p.pieces.forEach((q, i) => q.toggleAttribute("data-done", step > i)); };
  const clear = () => { timers.forEach(clearTimeout); timers = []; p.hand.style.opacity = "0"; };
  const again = () => { step = 0; x = -260; pace = 0; app.style.transform = ""; show(); play(1100); };
  /** Does a step, and any before it. */
  const done = (i: number) => { clear(); step = i + 1; if (i > 0) app.style.transform = ""; show(); wake(); if (step < 3) play(performance.now() < quiet ? 5000 : 1500); };

  const app = p.pieces[0].querySelector<HTMLElement>("[data-app]")!, folder = p.pieces[0].querySelector<HTMLElement>("[data-folder]")!, presses = p.pieces.slice(1).map(q => q.querySelector<HTMLElement>("[data-press]")!);
  const gap = () => { const a = app.getBoundingClientRect(), b = folder.getBoundingClientRect(); return b.left + b.width / 2 - a.left - a.width / 2; };
  /** The little hand that shows how it is done. */
  const reach = (el: HTMLElement, ms: number, dx = 0) => { const a = el.getBoundingClientRect(), b = p.world.getBoundingClientRect(); p.hand.style.transition = `transform ${ms}ms cubic-bezier(.5,0,.2,1), opacity .25s`; p.hand.style.transform = `translate(${a.left - b.left + a.width / 2 + dx}px,${a.top - b.top + a.height / 2}px)`; p.hand.style.opacity = "1"; };
  const play = (wait: number) => {
    if (still || !seen || step > 2) return;
    const i = step, el = i ? presses[i - 1] : app;
    p.pieces.forEach(q => q.removeAttribute("data-press"));
    later(() => { const a = el.getBoundingClientRect(), b = p.world.getBoundingClientRect(); p.hand.style.transition = "none"; p.hand.style.transform = `translate(${a.left - b.left + 90}px,${a.top - b.top + 130}px)`; p.hand.getBoundingClientRect(); reach(el, 650); }, wait);
    if (i) { later(() => el.toggleAttribute("data-down", true), wait + 800); later(() => { el.removeAttribute("data-down"); done(i); }, wait + 960); }
    else {
      later(() => { const g = gap(); app.style.transition = "transform .85s cubic-bezier(.5,0,.2,1)"; app.style.transform = `translate(${g}px,0)`; reach(folder, 850); }, wait + 850);
      later(() => drop(), wait + 1750);
    }
  };
  const drop = () => { app.style.transition = "transform .25s, opacity .25s"; app.style.transform = `translate(${gapOf}px,0) scale(.3)`; done(0); };
  let gapOf = 0, hold: { id: number; x: number; y: number } | null = null;
  const mine = () => { quiet = performance.now() + 9000; clear(); };
  app.addEventListener("pointerdown", e => { if (step) return; mine(); hold = { id: e.pointerId, x: e.clientX, y: e.clientY }; app.setPointerCapture(e.pointerId); app.style.transition = "none"; e.preventDefault(); }, o);
  app.addEventListener("pointermove", e => { if (e.pointerId === hold?.id) app.style.transform = `translate(${e.clientX - hold.x}px,${e.clientY - hold.y}px)`; }, o);
  const let_ = (e: PointerEvent) => {
    if (e.pointerId !== hold?.id) return;
    const moved = Math.hypot(e.clientX - hold.x, e.clientY - hold.y); hold = null;
    // Anywhere near the folder counts, and so does a plain click.
    if (moved < 5 || Math.hypot(e.clientX - hold0().x, e.clientY - hold0().y) < 74) drop();
    else { app.style.transition = "transform .4s cubic-bezier(.22,1,.36,1)"; app.style.transform = ""; play(4000); }
  };
  const hold0 = () => { const b = folder.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; };
  app.addEventListener("pointerup", let_, o); app.addEventListener("pointercancel", let_, o);
  presses.forEach((q, i) => q.addEventListener("click", () => { if (step > i + 1) return; mine(); done(i + 1); }, o));

  const fit = new ResizeObserver(() => { measure(); gapOf = folder.offsetLeft + folder.offsetWidth / 2 - app.offsetLeft - app.offsetWidth / 2; wake(); }); measure(); fit.observe(p.stage);
  if (still) step = 3; show();
  const view = new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) { wake(); clear(); play(step || x > 0 ? 900 : 1700); } if (!seen) { clear(); app.style.transform = step ? app.style.transform : ""; cancelAnimationFrame(raf); raf = 0; } }, { threshold: 0.35 }); view.observe(p.stage);
  return () => { off.abort(); clear(); fit.disconnect(); view.disconnect(); cancelAnimationFrame(raf); };
}
