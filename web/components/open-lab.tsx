"use client";
import { MinusIcon, PlusIcon } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Strip, type Frame, type Rect } from "@/lib/strip";
import { APPS, Scene, calm, type Shots } from "@/lib/try-strip-scene";
import { asset } from "@/lib/site";
import { Icon, Ring, Window } from "./try-strip-window";
import css from "./try-strip-window.module.css";

// Every screen is 1440 points wide. The heights leave out the menu bar and the Dock.
const W = 1440, H = 810, G = 8, MOST = 9, EDGE = 1;
type Kind = "sash" | "snapping" | "tiling";
const KINDS: Kind[] = ["sash", "snapping", "tiling"];
interface Stats { narrow: number; covered: number; past: number }

/** The width a window opens at, taken from the shape of its capture. */
const own = (shots: Shots, app: number) => { const s = shots[APPS[app].key]; return Math.round((s.width / s.height) * (H - 2 * G)); };
const still = (r: Rect): Frame => ({ ...r, scrolls: false, hidden: false });

/** Three ways to place the same windows. Each keeps its own state, as a real window manager would. */
class Desk {
  strip = new Strip(W, H); tiles: number[] = []; free = new Map<number, Rect>(); front: number[] = []; opened = 0;
  constructor(private shots: Shots) {}
  open(id: number, app: number) {
    const w = own(this.shots, app), last = this.strip.current;
    this.strip.insert(id, { p: w });
    this.tiles.splice(last === undefined ? 0 : this.tiles.indexOf(last) + 1, 0, id);
    // Snapping: the first two windows fill the halves. After that each one opens at its own size, on top.
    const half = (W - 3 * G) / 2, sides = [G, 2 * G + half], taken = [...this.free.values()], side = sides.find(x => !taken.some(r => r.x === x && r.w === half));
    const n = this.opened++, h = 600;
    this.free.set(id, side !== undefined ? { x: side, y: G, w: half, h: H - 2 * G } : { x: 90 + ((n * 214) % (W - w - 180)), y: 34 + ((n * 47) % (H - h - 60)), w: Math.min(w, 620), h });
    this.front.push(id);
  }
  close(id: number) { this.strip.remove(id); this.tiles = this.tiles.filter(t => t !== id); this.free.delete(id); this.front = this.front.filter(f => f !== id); }
  frames(kind: Kind): Map<number, Frame> {
    if (kind === "sash") return this.strip.frames();
    if (kind === "snapping") return new Map([...this.free].map(([id, r]) => [id, still(r)]));
    const w = (W - G) / this.tiles.length - G;
    return new Map(this.tiles.map((id, i) => [id, still({ x: G + i * (w + G), y: G, w, h: H - 2 * G })]));
  }
  /** Measured on the layout itself, so the numbers under the screens are the ones you see. */
  stats(kind: Kind): Stats {
    const s = kind === "sash" ? this.strip.scroll : 0, all = [...this.frames(kind)].map(([id, r]) => ({ ...r, x: r.x - s, z: this.front.indexOf(id) }));
    const over = (a: Rect, b: Rect) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > EDGE && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > EDGE;
    return { narrow: all.length ? Math.round(Math.min(...all.map(r => r.w))) : 0, covered: all.filter(a => all.some(b => b.z > a.z && over(a, b))).length, past: all.filter(r => r.x < -EDGE || r.x + r.w > W + EDGE).length };
  }
}

const NAMES: Record<Kind, string> = { sash: "Sash", snapping: "Snapping", tiling: "Tiling" };
const ABOUT: Record<Kind, string> = { sash: "Every window keeps its size. The row slides.", snapping: "New windows land on top.", tiling: "Every window gets narrower." };

/** Open windows and watch three ways of placing them, side by side. */
export function OpenLab({ shots }: { shots: Shots }) {
  const screens = useRef<Record<string, HTMLDivElement | null>>({}), box = useRef<HTMLDivElement>(null), desk = useRef<Desk>(null), scenes = useRef<Partial<Record<Kind, Scene>>>({});
  const next = useRef(0), mine = useRef(false), timers = useRef<number[]>([]);
  const [wins, setWins] = useState<{ id: number; app: number }[]>([]), [count, setCount] = useState(0), [stats, setStats] = useState<Record<Kind, Stats> | null>(null), [said, setSaid] = useState("");

  const desks = () => (desk.current ??= new Desk(shots));
  const refresh = () => { const d = desks(); setCount(d.tiles.length); setStats({ sash: d.stats("sash"), snapping: d.stats("snapping"), tiling: d.stats("tiling") }); };
  const add = (app: number) => { if (desks().tiles.length >= MOST) return; const id = next.current++; desks().open(id, app); setWins(w => [...w, { id, app }]); refresh(); };
  const cut = (id: number) => { desks().close(id); setWins(w => [...w]); refresh(); };
  const hands = () => { mine.current = true; timers.current.forEach(clearTimeout); };
  const say = () => { const n = desks().tiles.length; setSaid(n === 1 ? "1 window open." : `${n} windows open.`); };
  const click = (app: number) => { hands(); add(app); say(); };
  const to = (n: number) => { hands(); while (desks().tiles.length < n) add(next.current % APPS.length); while (desks().tiles.length > n) cut(Math.max(...desks().tiles)); say(); };

  // Every screen moves in the same frame.
  useLayoutEffect(() => {
    const d = desks();
    for (const kind of KINDS) {
      const s = scenes.current[kind];
      if (!s) continue;
      s.sync(d.frames(kind), { on: kind === "sash" ? d.strip.current : undefined, scroll: kind === "sash" ? d.strip.scroll : undefined });
      for (const [id, w] of s.wins) w.el.style.zIndex = String(kind === "snapping" ? 1 + d.front.indexOf(id) : kind === "sash" && id === d.strip.current ? 3 : 2);
    }
    const gone = window.setTimeout(() => setWins(w => { const left = w.filter(x => d.tiles.includes(x.id)); return left.length === w.length ? w : left; }), 260);
    return () => clearTimeout(gone);
  }, [wins]);

  useEffect(() => {
    const off = new AbortController(), o = { signal: off.signal }, d = desks(), made: Scene[] = [];
    for (const kind of KINDS) {
      const el = screens.current[kind]!, scene = new Scene(el, shots), sash = kind === "sash";
      scene.ms = 420; made.push(scene); scenes.current[kind] = scene;
      const at = (e: PointerEvent) => { const b = el.getBoundingClientRect(); return [(e.clientX - b.left) / scene.k, (e.clientY - b.top) / scene.k] as const; };
      let hot: HTMLElement | null = null, grip: { pid: number; x: number; from: number; slid: boolean; id: number | null; trail: [number, number][] } | null = null;
      const point = (id: number | null) => { const w = id === null ? null : scene.wins.get(id)?.el ?? null; if (hot === w) return; if (hot) delete hot.dataset.hot; hot = w; if (w) w.dataset.hot = "body"; };
      const land = (v: number) => { d.strip.scroll = scene.scroll.value; d.strip.land(scene.scroll.value + v * 0.16); scene.scroll.fling(d.strip.scroll, v); if (calm()) scene.finish(); for (const [id, w] of scene.wins) w.el.style.zIndex = id === d.strip.current ? "3" : "2"; scene.focus(d.strip.current); scene.wake(); refresh(); };
      const slide = (by: number) => { const [lo, hi] = d.strip.bounds(), v = scene.scroll.value; scene.scroll.jump(v + ((v <= lo && by < 0) || (v >= hi && by > 0) ? by * 0.3 : by)); scene.wake(); };
      el.addEventListener("pointerdown", e => { if (e.button || !e.isPrimary) return; hands(); const [x, y] = at(e); grip = { pid: e.pointerId, x, from: x, slid: false, id: scene.hit(x, y)?.id ?? null, trail: [[e.timeStamp, x]] }; }, o);
      el.addEventListener("pointermove", e => {
        const [x, y] = at(e);
        if (!grip) { if (e.pointerType === "mouse") point(scene.hit(x, y)?.id ?? null); return; }
        if (e.pointerId !== grip.pid) return;
        if (!grip.slid) { if (Math.abs(x - grip.from) * scene.k < 7) return; grip.slid = true; grip.id = null; grip.x = x; point(null); el.setPointerCapture(e.pointerId); }
        if (sash) { slide(grip.x - x); grip.trail.push([e.timeStamp, x]); if (grip.trail.length > 6) grip.trail.shift(); }
        grip.x = x;
      }, o);
      const up = (e: PointerEvent) => {
        if (!grip || e.pointerId !== grip.pid) return;
        const g = grip, [t0, x0] = g.trail[0], [t1, x1] = g.trail[g.trail.length - 1]; grip = null;
        if (g.slid) { if (sash) land(e.type === "pointerup" && t1 - t0 > 8 && e.timeStamp - t1 < 70 ? Math.max(-9000, Math.min(9000, (-(x1 - x0) / (t1 - t0)) * 1000)) : 0); }
        else if (e.type === "pointerup" && g.id !== null && d.tiles.includes(g.id)) { point(null); cut(g.id); say(); }
      };
      el.addEventListener("pointerup", up, o); el.addEventListener("pointercancel", up, o); el.addEventListener("pointerleave", () => point(null), o);
      if (sash) {
        let rest = 0;
        el.addEventListener("wheel", e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || e.ctrlKey) return; e.preventDefault(); hands(); slide((e.deltaX * (e.deltaMode ? 24 : 1)) / scene.k); clearTimeout(rest); rest = window.setTimeout(() => land(0), 110); }, { passive: false, ...o });
        el.addEventListener("keydown", e => {
          const on = d.strip.current, left = e.key === "ArrowLeft";
          if (e.ctrlKey || e.altKey || e.metaKey) return;
          if (left || e.key === "ArrowRight") { if (d.strip.move(left ? "left" : "right")) setWins(w => [...w]); refresh(); }
          else if ((e.key === "Delete" || e.key === "Backspace") && on !== undefined) { cut(on); say(); }
          else return;
          e.preventDefault(); hands();
        }, o);
      }
      const fit = new ResizeObserver(() => { const k = el.clientWidth / W; if (!k) return; scene.scale(k, H - 2 * G); scene.finish(); for (const w of scene.wins.values()) if (w.open) w.box(w.slot.w * k, w.slot.h * k); scene.wake(); });
      fit.observe(el); off.signal.addEventListener("abort", () => { fit.disconnect(); scene.stop(); });
    }
    if (!d.tiles.length) { add(0); add(1); d.strip.pick(0); if (calm()) add(2); } else setWins(w => [...w]);
    // Opens two windows the first time you see it, then waits for you.
    const seen = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; seen.disconnect(); if (!calm()) timers.current = [900, 2300].map((t, i) => window.setTimeout(() => { if (!mine.current) add(2 + i); }, t)); }, { threshold: 0.55 });
    seen.observe(box.current!);
    return () => { off.abort(); seen.disconnect(); timers.current.forEach(clearTimeout); };
    // The handlers read everything they need from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shots]);

  const screen = (kind: Kind) => (
    <div ref={el => { screens.current[kind] = el; }} {...(kind === "sash" ? { role: "group", tabIndex: 0, "aria-label": "A Sash strip. The arrow keys slide it, and Delete closes the window in focus." } : { "aria-hidden": true })} data-screen={kind} className={`relative aspect-[1440/810] w-full touch-pan-y select-none ${kind === "sash" ? "cursor-grab rounded-[14px] outline-offset-8 active:cursor-grabbing [--ring:var(--color-accent)]" : "cursor-pointer"}`}>
      <span className="absolute inset-0 rounded-[14px] bg-[#2a2f63] bg-cover bg-center" style={{ backgroundImage: `url(${asset("/scene/dusk.webp")})` }} />
      <div className={kind === "sash" ? "absolute inset-0 overflow-x-visible overflow-y-clip [--k:.2]" : "absolute inset-0 overflow-hidden rounded-[14px]"}>
        {kind === "sash" && <Ring />}
        {wins.map(w => <Window key={w.id} id={w.id} app={w.app} shots={shots} shut />)}
      </div>
      {kind === "sash" && <>{["right-full", "left-full"].map(side => <span key={side} className={`pointer-events-none absolute inset-y-0 z-[5] w-screen bg-page/62 ${side}`} />)}</>}
      <span className={`pointer-events-none absolute inset-0 z-[6] rounded-[14px] ${kind === "sash" ? "shadow-[0_0_0_4px_var(--color-ink),0_30px_60px_-30px_rgb(16_19_26/0.5)]" : "shadow-[0_0_0_3px_var(--color-ink)]"}`} />
      {!count && kind === "sash" && <p className="pointer-events-none absolute inset-0 grid place-items-center font-display text-[clamp(20px,3vw,30px)] text-white">Nothing is open.</p>}
    </div>
  );
  const numbers = (kind: Kind) => {
    const s = stats?.[kind], big = kind === "sash", list: [string, string][] = [[s && s.narrow ? `${s.narrow} pt` : "None", "narrowest window"], [String(s?.covered ?? 0), "partly covered"]];
    if (big) list.push([String(s?.past ?? 0), "past the edge"]);
    return (
      <dl className={`flex justify-center text-center ${big ? "gap-x-6 whitespace-nowrap" : "gap-x-5 max-sm:flex-col max-sm:gap-y-1 sm:gap-x-8"}`}>
        {list.map(([n, t]) => <div key={t} className={`flex flex-col-reverse ${big ? "" : "max-sm:flex-row-reverse max-sm:items-baseline max-sm:justify-center max-sm:gap-1.5"}`}><dt className="text-[13.5px] leading-snug text-quiet">{t}</dt><dd className={`leading-tight font-medium text-ink tabular-nums ${big ? "text-[22px] sm:text-[24px]" : "text-[17px] sm:text-[19px]"}`}>{n}</dd></div>)}
      </dl>
    );
  };

  return (
    <section id="open" className="section isolate overflow-x-clip">
      <div className="shell text-center">
        <h2 className="title-section">Open <em>another</em> window.</h2>
        <p className="lead mx-auto mt-4 max-w-[46ch]">The same windows on three Macs. Choose an app to open it, or a window to close it.</p>
      </div>
      <div ref={box}>
        <div className="shell mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
          <div role="group" aria-label="Open an app" className="flex gap-2.5">
            {APPS.map((a, i) => (
              <button key={a.key} type="button" disabled={count >= MOST} onClick={() => click(i)} aria-label={`Open ${a.name}`} className="group relative h-[52px] w-[66px] rounded-[13px] transition-transform duration-300 ease-spring hover:-translate-y-1 active:scale-90 disabled:cursor-default disabled:opacity-45 disabled:hover:translate-y-0">
                <span className="block h-full rounded-[13px] bg-tint bg-[length:118%_auto] bg-left-top bg-no-repeat shadow-[0_0_0_1px_rgb(16_19_26/0.12),0_8px_16px_-8px_rgb(16_19_26/0.4)]" style={shots[a.key].src ? { backgroundImage: `url(${shots[a.key].src})` } : undefined} />
                <span className="absolute -right-1.5 -bottom-1.5"><Icon app={i} size={24} /></span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Close a window" disabled={!count} onClick={() => to(count - 1)} className="chip w-10 px-0! disabled:cursor-default disabled:opacity-40"><MinusIcon weight="bold" /></button>
            <input type="range" min={0} max={MOST} step={1} value={count} onChange={e => to(+e.target.value)} aria-label="Windows open" aria-valuetext={`${count} windows`} style={{ "--at": count / MOST } as React.CSSProperties} className={`${css.range} w-[132px] sm:w-[170px]`} />
            <button type="button" aria-label="Open a window" disabled={count >= MOST} onClick={() => to(count + 1)} className="chip w-10 px-0! disabled:cursor-default disabled:opacity-40"><PlusIcon weight="bold" /></button>
            <span aria-hidden className="w-[86px] text-left text-[15px] text-ink tabular-nums">{count} {count === 1 ? "window" : "windows"}</span>
          </div>
        </div>
        <div className="mx-auto mt-9 w-[min(740px,76svh,100%-84px)]">{screen("sash")}</div>
        {/* Its numbers stand under the big screen, with the other two on either side. */}
        <div className="mx-auto mt-7 grid isolate w-[min(1080px,100%-32px)] relative z-[7] grid-cols-2 items-start gap-x-4 gap-y-7 lg:grid-cols-[1fr_1.15fr_1fr] lg:gap-x-10">
          <div className="col-span-2 text-center lg:order-2 lg:col-span-1 lg:pt-2"><h3 className="heading">{NAMES.sash}</h3><p className="mt-0.5 mb-3 text-[15.5px]">{ABOUT.sash}</p>{numbers("sash")}</div>
          {(["snapping", "tiling"] as const).map(kind => (
            <figure key={kind} className={kind === "tiling" ? "lg:order-3" : "lg:order-1"}>{screen(kind)}<figcaption className="mt-3.5 text-center"><h3 className="text-[17px] leading-tight font-semibold">{NAMES[kind]}</h3><p className="mt-0.5 mb-2 text-[14.5px] leading-snug">{ABOUT[kind]}</p>{numbers(kind)}</figcaption></figure>
          ))}
        </div>
        <p className="mt-7 px-5 text-center text-[13.5px] text-quiet">Measured on a screen 1440 points wide. Snapping keeps two windows in halves. Tiling uses equal columns.</p>
        <p className="sr-only" role="status">{said}</p>
      </div>
    </section>
  );
}
