"use client";
import { useEffect, useRef, useState } from "react";
import { keysOf, ACTIONS } from "@/lib/shortcuts";
import { asset } from "@/lib/site";
import { type Column, PRESETS, type Shape, Strip, type Width } from "@/lib/strip";
import { APPS, Scene, type Shots } from "@/lib/try-strip-scene";
import { Glyph, type GlyphName } from "./glyph";
import { Keys } from "./keys";
import { Ring, Window } from "./try-strip-window";

const key = (id: string) => keysOf(ACTIONS.find(a => a.id === id)!.chord("arrows"));
const CHAPTERS: { glyph: GlyphName; title: string; em: string; text: string; keys?: string[][] }[] = [
  { glyph: "open", title: "Open another", em: "window", text: "It lands beside the one you are using. The rest keep their width.", keys: [["cmd", "n"]] },
  { glyph: "slide", title: "Slide along the", em: "row", text: "Every window keeps its place, so you always know which way to go.", keys: [key("focus-left"), key("focus-right")] },
  { glyph: "widths", title: "Give one more", em: "room", text: "The others move over. They do not get squashed.", keys: [key("cycle-width")] },
  { glyph: "stack", title: "Stack the small", em: "ones", text: "Two windows share a column, and the row gets shorter.", keys: [key("stack")] },
  { glyph: "layouts", title: "See them all at", em: "once", text: "Then go back to the row, just as you left it.", keys: [key("layout-4"), key("layout-strip")] },
  { glyph: "hand", title: "Now you", em: "try", text: "Drag a title bar, pull an edge, or flick the whole row." },
];
const LAST = CHAPTERS.length - 1, SAFARI = 0, NOTES = 1, PICTURE = 2, SHELL = 3, PULL = 15;
const SIZES = ["A quarter", "A third", "Half", "Two thirds", "Three quarters", "Full width"];

interface Look { name: string; cols: { wins: number[]; r: number }[]; on: number; grid?: Shape; /** Where the row stands, from its start (0) to its end (1). */ along?: number }
/** What the screen shows at each point of the story. It only depends on how far you have scrolled, so it also plays backwards. */
function look(step: number, t: number, small: boolean): Look {
  const w = small ? { a: 0.8, b: 0.6, c: 0.75, d: 0.6, wide: 0.9 } : { a: 2 / 3, b: 1 / 3, c: 1 / 2, d: 1 / 3, wide: 2 / 3 };
  const a = { wins: [SAFARI], r: w.a }, b = { wins: [NOTES], r: w.b }, c = { wins: [PICTURE], r: w.c }, d = { wins: [SHELL], r: w.d };
  const ease = (from: number, to: number) => { const s = Math.min(1, Math.max(0, (t - from) / (to - from))); return s * s * (3 - 2 * s); };
  switch (step) {
    case 0: return t < 0.3 ? { name: "two", cols: [a, b], on: NOTES } : t < 0.62 ? { name: "three", cols: [a, b, c], on: PICTURE } : { name: "four", cols: [a, b, c, d], on: SHELL };
    case 1: { const along = 1 - ease(0.05, 0.85); return { name: "slide", cols: [a, b, c, d], on: along > 0.72 ? SHELL : along > 0.42 ? PICTURE : along > 0.12 ? NOTES : SAFARI, along }; }
    case 2: return { name: "widen", cols: [a, { ...b, r: w.b + (w.wide - w.b) * ease(0.12, 0.72) }, c, d], on: NOTES };
    case 3: return t < 0.28 ? { name: "apart", cols: [a, { ...b, r: w.c }, d, c], on: SHELL } : { name: "stacked", cols: [a, { wins: [NOTES, SHELL], r: w.c }, c], on: SHELL };
    case 4: return t < 0.12 ? { name: "stacked", cols: [a, { wins: [NOTES, SHELL], r: w.c }, c], on: SHELL } : t < 0.74 ? { name: "grid", cols: [a, { wins: [NOTES, SHELL], r: w.c }, c], on: SHELL, grid: "4" } : { name: "stacked", cols: [a, { wins: [NOTES, SHELL], r: w.c }, c], on: SHELL };
    default: return { name: "yours", cols: [a, b, c, d], on: NOTES };
  }
}

type Held =
  | { kind: "wait" | "slide" }
  | { kind: "lift"; id: number; gx: number; gy: number; base: Column[]; mids: number[]; from: number; to: number; over: number | null }
  | { kind: "edge"; id: number; col: Column; side: 1 | -1; start: number; scroll: number; snap: number | null };

/** The strip, told by scrolling. The windows can also be moved by hand at any point, and the next chapter tidies up. */
export function Story({ shots }: { shots: Shots }) {
  const box = useRef<HTMLDivElement>(null), root = useRef<HTMLDivElement>(null), drop = useRef<HTMLSpanElement>(null), badge = useRef<HTMLSpanElement>(null), car = useRef<HTMLSpanElement>(null), words = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const el = root.current!, strip = new Strip(1200, 560), scene = new Scene(el, shots), off = new AbortController(), o = { signal: off.signal };
    let small = false, now = -1, name = "", mine = false, raf = 0, ready = false, pan = 0, resting = 0, lastY = 0;
    let grip: { pid: number; x: number; y: number; lx: number; touch: boolean; hit: ReturnType<Scene["hit"]>; trail: [number, number][] } | null = null, held: Held = { kind: "wait" };
    scene.ms = 380;

    const show = (animate = true) => {
      const on = strip.current;
      scene.sync(strip.frames(), { on, scroll: strip.scroll, animate });
      for (const [id, w] of scene.wins) w.el.style.zIndex = w.held ? "9" : id === on ? "3" : "2";
    };
    const press = () => words.current!.querySelectorAll(`[data-chapter="${now}"] [data-key]`).forEach(k => { k.setAttribute("data-down", ""); setTimeout(() => k.removeAttribute("data-down"), 300); });

    const tell = (animate = true) => {
      raf = 0;
      if (!ready) return;
      const b = box.current!.getBoundingClientRect(), p = Math.min(1, Math.max(0, -b.top / (b.height - innerHeight))), at = Math.min(LAST, Math.floor(p * CHAPTERS.length)), t = p * CHAPTERS.length - at;
      car.current!.style.transform = `translate3d(${Math.min(1, (at + t) / LAST) * car.current!.parentElement!.clientWidth}px,0,0)`;
      if (at !== now) { now = at; mine = false; setStep(at); }
      if (mine) return;
      const s = look(at, t, small), fresh = s.name !== name, width = (r: number): Width => ({ r });
      if (!fresh && s.along === undefined && s.name !== "widen") return;
      let_go();
      strip.cols = s.cols.map(c => ({ wins: [...c.wins], weights: c.wins.map(() => 1), active: Math.max(0, c.wins.indexOf(s.on)), width: width(c.r), back: null, tabbed: false }));
      strip.focus = strip.indexOf(s.on); strip.grid = null; strip.shown = [];
      if (s.along !== undefined) strip.scroll = Math.round(s.along * Math.max(0, strip.content - strip.view)); else strip.reveal();
      if (s.grid) strip.lay(s.grid);
      if (fresh && name && b.top < innerHeight) press();
      name = s.name; show(animate);
    };
    const soon = () => { raf ||= requestAnimationFrame(() => tell()); };

    // By hand. The same moves as in the app.
    const at = (e: PointerEvent) => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] as const; };
    const slide = (d: number, soft = true) => {
      mine = true;
      if (strip.grid) { strip.leave(); show(); }
      const [lo, hi] = strip.bounds(), v = scene.scroll.value, over = Math.max(0, lo - v, v - hi), out = (v <= lo && d < 0) || (v >= hi && d > 0);
      scene.scroll.jump(soft ? v + (out ? (d * 0.4) / (1 + over / 60) : d) : Math.min(Math.max(v + d, Math.min(lo, v)), Math.max(hi, v)));
      strip.scroll = scene.scroll.value; scene.wake();
    };
    const land = (speed: number) => { const v = Math.min(Math.max(speed, -9000), 9000); strip.scroll = scene.scroll.value; strip.land(strip.scroll + v * 0.16); scene.scroll.fling(strip.scroll, v); show(); };
    const tag = (text: string | null, x = 0, y = 0, on = false) => {
      const b = badge.current!; b.style.opacity = text ? "1" : "0";
      if (!text) return;
      if (b.textContent !== text) b.textContent = text;
      b.toggleAttribute("data-on", on); b.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
    };
    const lift = (id: number, x: number, y: number) => {
      const w = scene.wins.get(id)!, from = strip.indexOf(id), xs = strip.offsets();
      strip.cols[from].active = strip.cols[from].wins.indexOf(id); strip.focus = from;
      held = { kind: "lift", id, gx: x - w.now.x, gy: y - w.now.y, base: [...strip.cols], mids: strip.cols.map((c, i) => xs[i] + strip.width(c) / 2), from, to: from, over: null };
      w.held = { x: w.now.x, y: w.now.y }; w.el.dataset.lift = ""; show();
      const near = () => { // Holding a window at the edge of the screen slides the row under it.
        if (held.kind !== "lift" || !grip) return;
        const d = grip.lx < 56 ? grip.lx - 56 : grip.lx > strip.W - 56 ? grip.lx - strip.W + 56 : 0;
        if (d) { slide(Math.max(-14, Math.min(14, d * 0.22)), false); carry(grip.lx, lastY); }
        pan = requestAnimationFrame(near);
      };
      pan = requestAnimationFrame(near);
    };
    const carry = (x: number, y: number) => {
      if (held.kind !== "lift") return;
      const h = held, w = scene.wins.get(h.id)!, zone = drop.current!;
      lastY = y; w.held = { x: x - h.gx, y: Math.max(-10, y - h.gy) };
      let over: number | null = null;
      for (const [id, q] of scene.wins) { const s = q.slot, left = s && s.x - scene.scroll.value; if (q.open && !h.base[h.from].wins.includes(id) && x > left + s.w * 0.22 && x < left + s.w * 0.78 && y > s.y + s.h * 0.3 && y < s.y + s.h) over = id; }
      if (over !== h.over) { h.over = over; zone.style.opacity = over === null ? "0" : "1"; if (over !== null) { const s = scene.wins.get(over)!.slot; zone.style.width = `${s.w}px`; zone.style.height = `${s.h / 2}px`; } }
      tag(over === null ? null : `Stack with ${APPS[over].name}`, x, y - 26, true);
      if (over !== null) { const s = scene.wins.get(over)!.slot; zone.style.transform = `translate3d(${s.x - scene.scroll.value}px,${s.y + s.h / 2}px,0)`; }
      else {
        const to = h.mids.filter((m, i) => i !== h.from && x - strip.outer + scene.scroll.value > m).length;
        if (to !== h.to) { h.to = to; const rest = h.base.filter((_, i) => i !== h.from); rest.splice(to, 0, h.base[h.from]); strip.cols = rest; strip.focus = to; show(); return; }
      }
      scene.wake();
    };
    const pull = (x: number) => {
      if (held.kind !== "edge" || !grip) return;
      const h = held, raw = Math.min(Math.max(h.start + (x - grip.x) * h.side, 140), strip.view), near = PRESETS.map(r => ({ r, p: strip.points(r) })).sort((a, b) => Math.abs(a.p - raw) - Math.abs(b.p - raw))[0], d = raw - near.p;
      const w = Math.abs(d) < PULL ? near.p + (d / PULL) ** 3 * PULL : raw; // Close to a set width the edge slows down and settles on it.
      h.snap = Math.abs(d) < PULL * 0.6 ? near.r : null; h.col.width = { p: w }; strip.scroll = h.side < 0 ? h.scroll + w - h.start : h.scroll; show(false);
      const n = scene.wins.get(h.id)!.now, i = PRESETS.findIndex(p => p === h.snap);
      tag(i < 0 ? `${Math.round(strip.ratio(h.col) * 100)}%` : SIZES[i], h.side > 0 ? n.x + n.w : n.x, n.y + n.h / 2, i >= 0);
    };
    const let_go = (keep = false) => {
      const h = held, g = grip;
      held = { kind: "wait" }; grip = null; cancelAnimationFrame(pan); delete el.dataset.hold; drop.current!.style.opacity = "0"; tag(null);
      if (g && el.hasPointerCapture(g.pid)) el.releasePointerCapture(g.pid);
      if (h.kind === "lift") {
        const w = scene.wins.get(h.id)!; w.held = null; delete w.el.dataset.lift;
        if (!keep) { strip.cols = h.base; strip.focus = h.from; } else if (h.over !== null) strip.stackInto(h.id, strip.indexOf(h.over));
        strip.reveal(); show();
      } else if (h.kind === "edge") { if (h.snap) h.col.width = { r: h.snap }; strip.reveal(); show(); }
      else if (h.kind === "slide") { const t = g!.trail, end = t[t.length - 1], span = end[0] - t[0][0]; land(keep && span > 8 && performance.now() - end[0] < 70 ? (-(end[1] - t[0][1]) / span) * 1000 : 0); }
    };
    const down = (e: PointerEvent) => {
      if (e.button || grip || !e.isPrimary) return;
      const [x, y] = at(e), touch = e.pointerType !== "mouse";
      let hit = scene.hit(x, y, touch ? 10 : 7);
      if (hit && touch && small && (hit.zone === "close" || hit.zone === "zoom")) hit = { ...hit, zone: "bar" };
      grip = { pid: e.pointerId, x, y, lx: x, touch, hit, trail: [[e.timeStamp, x]] };
    };
    let hot: HTMLElement | null = null;
    const point = (x: number, y: number) => {
      const h = scene.hit(x, y, 7), w = h ? scene.wins.get(h.id)!.el : null;
      if (hot && hot !== w) delete hot.dataset.hot;
      hot = w;
      if (w && h) { if (h.zone === "close" || h.zone === "zoom") w.dataset.hot = h.zone; else delete w.dataset.hot; }
      const zone = strip.grid && h?.zone !== "close" && h?.zone !== "zoom" ? "body" : h?.zone ?? "";
      if (el.dataset.zone !== zone) el.dataset.zone = zone;
    };
    const move = (e: PointerEvent) => {
      const [x, y] = at(e);
      if (!grip) { if (e.pointerType === "mouse") point(x, y); return; }
      if (e.pointerId !== grip.pid) return;
      const g = grip, dx = x - g.lx;
      if (held.kind === "wait") {
        const far = Math.abs(x - g.x), tall = Math.abs(y - g.y);
        if (Math.max(far, g.touch ? 0 : tall) < (g.touch ? 8 : 4) || (g.touch && tall > far)) return;
        el.setPointerCapture(g.pid); mine = true;
        const z = g.hit?.zone;
        if (g.hit && (z === "left" || z === "right") && !strip.grid) {
          const id = g.hit.id, i = strip.indexOf(id); strip.focus = i; strip.cols[i].active = strip.cols[i].wins.indexOf(id);
          held = { kind: "edge", id, col: strip.cols[i], side: z === "right" ? 1 : -1, start: strip.width(strip.cols[i]), scroll: strip.scroll, snap: null }; el.dataset.hold = "edge";
        } else if (g.hit && z === "bar" && !strip.grid) { lift(g.hit.id, g.x, g.y); el.dataset.hold = "lift"; }
        else { held = { kind: "slide" }; el.dataset.hold = "slide"; g.lx = x; return; }
      }
      g.lx = x; g.trail.push([e.timeStamp, x]);
      while (g.trail.length > 2 && e.timeStamp - g.trail[0][0] > 90) g.trail.shift();
      if (held.kind === "slide") slide(-dx); else if (held.kind === "lift") carry(x, y); else pull(x);
    };
    const up = (e: PointerEvent) => {
      if (!grip || e.pointerId !== grip.pid) return;
      if (held.kind !== "wait") return let_go(true);
      const { hit } = grip; grip = null;
      if (!hit) return;
      mine = true;
      if (hit.zone === "close") { strip.remove(hit.id); show(); if (!strip.cols.length) { mine = false; name = ""; setTimeout(() => tell(), 500); } return; }
      strip.pick(hit.id); if (hit.zone === "zoom") strip.full(); show();
    };
    const cancel = (e: PointerEvent) => { if (grip && e.pointerId === grip.pid) let_go(); };
    const leave = () => { if (hot) delete hot.dataset.hot; hot = null; };
    const wheel = (e: WheelEvent) => {
      const d = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      if (e.ctrlKey || !d || (!e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY)) || !strip.cols.length) return;
      e.preventDefault(); if (grip) return;
      clearTimeout(resting); slide(d * (e.deltaMode ? 24 : 1)); resting = window.setTimeout(() => land(0), 110);
    };
    const type = (e: KeyboardEvent) => {
      const id = { ArrowLeft: "focus-left", ArrowRight: "focus-right", ArrowUp: "focus-up", ArrowDown: "focus-down" }[e.key];
      if (!id || e.metaKey || !strip.run(id)) return;
      e.preventDefault(); mine = true; show();
    };

    const fit = new ResizeObserver(() => {
      const W = el.clientWidth, H = el.clientHeight;
      if (!W || !H || (ready && W === strip.W && H === strip.H)) return;
      strip.W = W; strip.H = H; small = W < 640; ready = true; mine = false; name = "";
      scene.scale(1, strip.tall); tell(false);
    });
    fit.observe(el); addEventListener("scroll", soon, { ...o, passive: true });
    el.addEventListener("pointerdown", down, o); el.addEventListener("pointermove", move, o); el.addEventListener("pointerup", up, o); el.addEventListener("pointercancel", cancel, o); el.addEventListener("pointerleave", leave, o);
    el.addEventListener("wheel", wheel, { ...o, passive: false }); el.addEventListener("keydown", type, o);
    return () => { off.abort(); fit.disconnect(); clearTimeout(resting); cancelAnimationFrame(raf); cancelAnimationFrame(pan); scene.stop(); };
  }, [shots]);

  return (
    <section id="features" style={{ scrollMarginTop: -104 }} data-nav="features" aria-label="How Sash works" className="scroll-mt-0">
      <div ref={box} style={{ height: `calc(${CHAPTERS.length} * 62svh + 100svh)` }}>
        <div className="sticky top-0 flex h-svh min-h-[560px] flex-col items-center overflow-hidden pt-[clamp(92px,12svh,116px)] pb-4">
          <div ref={words} className="shell grid shrink-0 text-center">
            {CHAPTERS.map((c, i) => (
              <div key={c.title} data-chapter={i} inert={i !== step} className={`col-start-1 row-start-1 flex flex-col items-center transition-[opacity,transform] duration-500 ease-out ${i === step ? "delay-100" : i < step ? "-translate-y-5 opacity-0 duration-200!" : "translate-y-5 opacity-0 duration-200!"}`}>
                <h2 className="title-section flex flex-wrap items-center justify-center gap-x-4 max-sm:gap-x-2.5"><Glyph name={c.glyph} weight={1.5} className="size-[0.95em]" /><span>{c.title} <em>{c.em}</em></span></h2>
                <p className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[clamp(16px,1.4vw,18px)] leading-snug text-balance">{c.text}{c.keys && <span className="flex gap-2.5">{c.keys.map(k => <Keys key={k.join()} keys={k} />)}</span>}</p>
              </div>
            ))}
          </div>
          <div className="relative mt-6 min-h-0 w-[min(100%-32px,1500px)] flex-1 overflow-clip rounded-panel bg-[#2a2461] bg-cover bg-[50%_70%] shadow-panel" style={{ backgroundImage: `url(${asset("/scene/dusk.webp")})` }}>
            <div ref={root} tabIndex={0} role="application" aria-label="A Mac screen with a strip of windows. The arrow keys move focus." className="absolute inset-0 touch-pan-y outline-none select-none focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-white data-[hold=edge]:cursor-ew-resize! data-[hold=lift]:cursor-grabbing! data-[hold=slide]:cursor-grabbing! data-[zone=bar]:cursor-grab data-[zone=close]:cursor-pointer data-[zone=left]:cursor-ew-resize data-[zone=right]:cursor-ew-resize data-[zone=zoom]:cursor-pointer data-[zone='']:cursor-grab">
              <Ring />
              {APPS.map((a, i) => <Window key={a.key} id={i} app={i} shots={shots} lights />)}
              <span ref={drop} aria-hidden className="pointer-events-none absolute top-0 left-0 z-[5] rounded-xl bg-accent/70 opacity-0 ring-2 ring-white/70 transition-opacity duration-150 ring-inset" />
              <span ref={badge} aria-hidden className="pointer-events-none absolute top-0 left-0 z-10 rounded-full bg-ink px-3 py-1.5 text-[13px] leading-none font-medium whitespace-nowrap text-white tabular-nums opacity-0 shadow-lg transition-opacity duration-150 data-on:bg-accent" />
            </div>
          </div>
          {/* How far along the story you are: one cabin on its way over. */}
          <div aria-hidden className="relative mt-4 h-9 w-[min(360px,70vw)] shrink-0">
            <span className="absolute inset-x-0 top-[3px] h-[2px] rounded-full bg-ink/20" />
            {CHAPTERS.map((c, i) => <span key={c.title} className={`absolute top-0 size-2 -translate-x-1/2 rounded-full transition-colors duration-300 ${i <= step ? "bg-ink" : "bg-[#b9c0cb]"}`} style={{ left: `${(i / LAST) * 100}%` }} />)}
            <span ref={car} className="absolute top-[-1px] left-0"><img src={asset("/scene/day-a.webp")} alt="" width={244} height={270} loading="lazy" className="w-[34px] max-w-none -translate-x-1/2" /></span>
          </div>
        </div>
      </div>
    </section>
  );
}
