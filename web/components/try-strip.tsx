"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ACTIONS, code, keysOf } from "@/lib/shortcuts";
import { CELLS, PRESETS, TAB_BAR, Strip, type Column, type Shape, Spring } from "@/lib/strip";
import { APPS, Scene, calm, type Shots } from "@/lib/try-strip-scene";
import { asset } from "@/lib/site";
import { Keys } from "./keys";
import { Icon, Ring, Window } from "./try-strip-window";

const LARGE = [1 / 2, 1 / 3, 2 / 3, 1 / 3], SMALL = [0.75, 2 / 3, 0.75, 2 / 3], NARROW = PRESETS.filter(r => r >= 0.5), PULL = 15;
const SIZES = ["A quarter", "A third", "Half", "Two thirds", "Three quarters", "The full width"];
const KEYS = new Map(ACTIONS.map(a => [a.id, a.chord("arrows")]));
const keys = (id: string) => keysOf(KEYS.get(id)!);

interface Hint { text: string; how?: string; keys?: string[]; more?: string }
interface Look { hint: Hint; open: boolean[]; grid: Shape | null; stacked: boolean; tabs: { ids: number[]; active: number }[]; live: boolean }
type Held =
  | { kind: "wait" | "slide" }
  | { kind: "lift"; id: number; gx: number; gy: number; base: Column[]; mids: number[]; from: number; to: number; over: number | null; scroll: number }
  | { kind: "edge"; id: number; col: Column; side: 1 | -1; start: number; scroll: number; snap: number | null };

/** The strip itself. Slide it, drag a title bar, pull an edge, or use the app's own keys. */
export function TryStrip({ shots }: { shots: Shots }) {
  const root = useRef<HTMLDivElement>(null), all = useRef<HTMLDivElement>(null), map = useRef<HTMLDivElement>(null), drop = useRef<HTMLSpanElement>(null), badge = useRef<HTMLSpanElement>(null), stage = useRef<Scene>(null);
  const act = useRef<(id: string) => void>(() => {}), open = useRef<(app: number) => void>(() => {});
  const [look, setLook] = useState<Look>({ hint: { text: "Drag a title bar, pull an edge, or slide the whole row." }, open: [true, true, true, true], grid: null, stacked: false, tabs: [], live: false });

  useEffect(() => {
    const el = root.current!, area = all.current!, mini = map.current!, strip = new Strip(1200, 560), scene = stage.current = new Scene(el, shots);
    const blocks = [...mini.querySelectorAll<HTMLElement>("[data-block]")], port = mini.querySelector<HTMLElement>("[data-port]")!, span = new Spring(1);
    let small: boolean | null = null, reach = 132, hint: Hint | null = null, intro = 0, resting = 0, pan = 0;
    let grip: { pid: number; x: number; y: number; lx: number; touch: boolean; hit: ReturnType<Scene["hit"]>; tab: number | null; trail: [number, number][] } | null = null, held: Held = { kind: "wait" };
    scene.ms = 320; scene.extra.push(span);

    const at = (e: PointerEvent | WheelEvent) => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] as const; };
    const name = (id: number) => APPS[id].name;

    scene.onpaint = () => {
      for (const bar of el.querySelectorAll<HTMLElement>("[data-tabs]")) {
        const w = scene.wins.get(+bar.dataset.tabs!);
        if (w?.open) { bar.style.transform = `translate3d(${w.now.x}px,${w.now.y - TAB_BAR}px,0)`; bar.style.width = `${w.slot.w}px`; bar.style.opacity = "1"; }
      }
      const k = reach / span.value, from = scene.scroll.value, lead = Math.min(0, strip.bounds()[0]);
      blocks.forEach((b, id) => {
        const w = scene.wins.get(id);
        b.style.opacity = w?.open && !w.slot.hidden ? "1" : "0";
        if (w) b.style.transform = `translate(${(w.now.x - strip.outer + from - lead) * k}px,${((w.now.y - strip.outer) / strip.tall) * 26}px) scale(${Math.max(0.01, (w.now.w * k - 2) / 100)},${(w.now.h / strip.tall) * 26 / 100})`;
      });
      port.style.transform = `translateX(${(from - lead) * k}px)`; port.style.width = `${Math.min(reach, strip.view * k)}px`;
    };
    const show = (h: Hint | null = null, animate = true) => {
      if (h) hint = h;
      const on = strip.current, frames = strip.frames();
      span.target !== Math.max(strip.content, strip.view) && span.glide(Math.max(strip.content, strip.view));
      scene.sync(frames, { on, scroll: strip.scroll, animate });
      for (const [id, w] of scene.wins) w.el.style.zIndex = w.held ? "9" : id === on ? "3" : strip.cols.some(c => c.tabbed && c.wins.includes(id) && c.wins[c.active] !== id) ? "1" : "2";
      blocks.forEach((b, id) => b.toggleAttribute("data-on", id === on));
      setLook(l => ({ ...l, hint: hint ?? l.hint, open: APPS.map((_, i) => frames.has(i)), grid: strip.grid, stacked: (strip.column?.wins.length ?? 0) > 1, tabs: strip.grid ? [] : strip.cols.filter(c => c.tabbed).map(c => ({ ids: [...c.wins], active: c.wins[c.active] })) }));
    };
    const same = (text: string, id: string, more?: string): Hint => ({ text, how: "Same as", keys: keys(id), more });
    const touch = () => { clearTimeout(intro); clearTimeout(resting); };
    const width = () => { const r = strip.column ? strip.ratio(strip.column) : 0, i = PRESETS.findIndex(p => Math.abs(p - r) < 0.004); return i < 0 ? `${Math.round(r * 100)}% of the screen.` : i === 5 ? "The full width." : `${SIZES[i]} of the screen.`; };

    const describe = (id: string): string => {
      const on = strip.current!, n = strip.cols.length;
      if (id.startsWith("focus") || id.startsWith("jump")) return `${name(on)} is in focus.`;
      if (id === "move-left" || id === "move-right") return strip.grid ? `${name(on)} traded places.` : `${name(on)} is now column ${strip.focus + 1} of ${n}.`;
      if (id.startsWith("move")) return `${name(on)} moved in the stack.`;
      if (id.startsWith("layout")) return id === "layout-strip" ? "Back to the strip, with every width as you left it." : `${strip.shown.length === 1 ? "One window" : ["", "", "Two", "Three", "Four", "Five", "Six"][strip.shown.length] + " windows"} laid out at once.`;
      return ({ stack: "Stacked in one column.", unstack: "Back in its own column.", tabs: strip.column?.tabbed ? "The stack is now tabs." : "The tabs are a stack again.", equalize: "Even heights.", center: "In the middle of the screen.", "match-widths": "Every column has this width." } as Record<string, string>)[id] ?? width();
    };
    const run = (id: string) => {
      touch(); let_go();
      if (!strip.cols.length) return show({ text: "Nothing is open. Pick an app from the dock." });
      const did = strip.run(id);
      if (did) return show(same(describe(id), id));
      const why: Hint = id === "tabs" ? same("Tabs need a stack. Stack two windows first.", "stack") : id.startsWith("layout") ? { text: "You are on the strip already." }
        : id === "unstack" || id === "equalize" ? same("This window is not in a stack.", "stack") : { text: strip.cols.length < 2 ? "There is only one column." : id.endsWith("up") || id.endsWith("down") ? "Nothing above or below in this column." : "That is the end of the row." };
      show(why);
    };
    act.current = run;
    const shut = (id: number) => { touch(); strip.remove(id); show({ text: strip.cols.length ? `${name(id)} closed. The others kept their widths.` : "That was the last one. Pick an app from the dock.", how: "In any app, press", keys: ["cmd", "w"] }); };
    open.current = id => {
      touch(); let_go();
      if (strip.indexOf(id) >= 0) { strip.pick(id); return show(same(`${name(id)} is in focus.`, `jump-${strip.focus + 1}`)); }
      strip.insert(id, { r: (small ? SMALL : LARGE)[id] }); show({ text: `${name(id)} opened beside the window in focus.`, how: "In most apps, press", keys: ["cmd", "n"] });
    };

    // Sliding by hand. Past either end the row resists.
    const slide = (d: number, soft = true) => {
      if (strip.grid) { strip.leave(); show(); }
      const [lo, hi] = strip.bounds(), v = scene.scroll.value, over = Math.max(0, lo - v, v - hi), out = (v <= lo && d < 0) || (v >= hi && d > 0);
      scene.scroll.jump(soft ? v + (out ? (d * 0.4) / (1 + over / 60) : d) : Math.min(Math.max(v + d, Math.min(lo, v)), Math.max(hi, v)));
      strip.scroll = scene.scroll.value; scene.wake();
    };
    const land = (speed: number) => {
      const v = Math.min(Math.max(speed, -9000), 9000);
      strip.scroll = scene.scroll.value; strip.land(strip.scroll + v * 0.16);
      scene.scroll.fling(strip.scroll, v);
      if (strip.current !== undefined) show({ text: "Slide the row by hand.", how: "In the app, hold", keys: ["alt"], more: "and scroll with two fingers" });
    };

    const tag = (text: string | null, x = 0, y = 0, on = false) => {
      const b = badge.current!;
      b.style.opacity = text ? "1" : "0";
      if (!text) return;
      if (b.textContent !== text) b.textContent = text;
      b.toggleAttribute("data-on", on); b.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
    };

    const lift = (id: number, x: number, y: number) => {
      const w = scene.wins.get(id)!, from = strip.indexOf(id), xs = strip.offsets();
      strip.cols[from].active = strip.cols[from].wins.indexOf(id); strip.focus = from;
      held = { kind: "lift", id, gx: x - w.now.x, gy: y - w.now.y, base: [...strip.cols], mids: strip.cols.map((c, i) => xs[i] + strip.width(c) / 2), from, to: from, over: null, scroll: strip.scroll };
      w.held = { x: w.now.x, y: w.now.y }; w.el.dataset.lift = ""; show({ text: strip.cols.length > 1 ? "Let go between two windows to move it, or on the middle of one to stack." : "Open another window to have somewhere to put it." });
      const near = () => { // Holding a window at the edge of the screen slides the row under it.
        if (held.kind !== "lift" || !grip) return;
        const d = grip.lx < 56 ? grip.lx - 56 : grip.lx > strip.W - 56 ? grip.lx - strip.W + 56 : 0;
        if (d) { slide(Math.max(-14, Math.min(14, d * 0.22)), false); carry(grip.lx, last); }
        pan = requestAnimationFrame(near);
      };
      pan = requestAnimationFrame(near);
    };
    let last = 0;
    const carry = (x: number, y: number) => {
      if (held.kind !== "lift") return;
      const h = held, w = scene.wins.get(h.id)!, zone = drop.current!;
      last = y; w.held = { x: x - h.gx, y: Math.max(-10, y - h.gy) };
      let over: number | null = null;
      for (const [id, o] of scene.wins) {
        const s = o.slot, left = s.x - scene.scroll.value;
        if (o.open && !h.base[h.from].wins.includes(id) && o.el.style.zIndex !== "1" && x > left + s.w * 0.22 && x < left + s.w * 0.78 && y > s.y + s.h * 0.3 && y < s.y + s.h) over = id;
      }
      if (over !== h.over) {
        h.over = over; zone.style.opacity = over === null ? "0" : "1";
        if (over !== null) { const s = scene.wins.get(over)!.slot; zone.style.width = `${s.w}px`; zone.style.height = `${s.h / 2}px`; }
      }
      tag(over === null ? null : `Stack with ${name(over)}`, x, y - 26, true);
      if (over !== null) { const s = scene.wins.get(over)!.slot; zone.style.transform = `translate3d(${s.x - scene.scroll.value}px,${s.y + s.h / 2}px,0)`; }
      else {
        const content = x - strip.outer + scene.scroll.value, to = h.mids.filter((m, i) => i !== h.from && content > m).length;
        if (to !== h.to) { h.to = to; const rest = h.base.filter((_, i) => i !== h.from); rest.splice(to, 0, h.base[h.from]); strip.cols = rest; strip.focus = to; show(); return; }
      }
      scene.wake();
    };
    const pull = (x: number) => {
      if (held.kind !== "edge" || !grip) return;
      const h = held, raw = Math.min(Math.max(h.start + (x - grip.x) * h.side, 140), strip.view), near = strip.presets.map(r => ({ r, p: strip.points(r) })).sort((a, b) => Math.abs(a.p - raw) - Math.abs(b.p - raw))[0], d = raw - near.p;
      // Close to a preset width the edge slows down and settles on it.
      const w = Math.abs(d) < PULL ? near.p + (d / PULL) ** 3 * PULL : raw;
      h.snap = Math.abs(d) < PULL * 0.6 ? near.r : null;
      h.col.width = { p: w }; h.col.back = null;
      strip.scroll = h.side < 0 ? h.scroll + w - h.start : h.scroll;
      show(null, false);
      const n = scene.wins.get(h.id)!.now, i = PRESETS.findIndex(p => p === h.snap);
      tag(i < 0 ? `${Math.round(strip.ratio(h.col) * 100)}%` : SIZES[i], h.side > 0 ? n.x + n.w : n.x, n.y + n.h / 2, i >= 0);
    };
    /** Ends whatever the hand was doing. `keep` is false when the browser or a key took over. */
    const let_go = (keep = false) => {
      const h = held, g = grip;
      held = { kind: "wait" }; grip = null; cancelAnimationFrame(pan); delete el.dataset.hold;
      drop.current!.style.opacity = "0"; tag(null);
      if (g && el.hasPointerCapture(g.pid)) el.releasePointerCapture(g.pid);
      if (h.kind === "lift") {
        const w = scene.wins.get(h.id)!;
        w.held = null; delete w.el.dataset.lift;
        if (!keep) { strip.cols = h.base; strip.focus = h.from; strip.reveal(); return show({ text: `${name(h.id)} went back.` }); }
        if (h.over !== null) { const on = name(h.over); strip.stackInto(h.id, strip.indexOf(h.over)); return show({ text: `${name(h.id)} joined the column with ${on}.`, how: "In the app, press", keys: keys("stack") }); }
        strip.reveal();
        const n = h.to - h.from;
        show(n ? same(describe("move-right"), n > 0 ? "move-right" : "move-left", Math.abs(n) > 1 ? `${Math.abs(n)} times` : undefined) : { text: `${name(h.id)} is where it was.` });
      } else if (h.kind === "edge") {
        if (h.snap) h.col.width = { r: h.snap };
        strip.reveal(); show({ text: width(), how: "Step through set widths with", keys: keys("cycle-width") });
      } else if (h.kind === "slide") {
        const t = g!.trail, first = t[0], end = t[t.length - 1], span = end[0] - first[0];
        land(keep && span > 8 && performance.now() - end[0] < 70 ? (-(end[1] - first[1]) / span) * 1000 : 0);
      }
    };

    const down = (e: PointerEvent) => {
      if (e.button || grip || !e.isPrimary) return;
      touch(); el.dataset.mouse = ""; el.focus({ preventScroll: true });
      const [x, y] = at(e), touchy = e.pointerType !== "mouse", tab = (e.target as Element).closest<HTMLElement>("[data-tab]");
      let hit = scene.hit(x, y, touchy ? 10 : 7);
      if (hit && touchy && small && (hit.zone === "close" || hit.zone === "zoom")) hit = { ...hit, zone: "bar" };
      grip = { pid: e.pointerId, x, y, lx: x, touch: touchy, hit, tab: tab ? +tab.dataset.tab! : null, trail: [[e.timeStamp, x]] };
    };
    const move = (e: PointerEvent) => {
      const [x, y] = at(e);
      if (!grip) { if (e.pointerType === "mouse") point(x, y); return; }
      if (e.pointerId !== grip.pid) return;
      const g = grip, dx = x - g.lx;
      if (held.kind === "wait") {
        const far = Math.abs(x - g.x), tall = Math.abs(y - g.y);
        if (Math.max(far, g.touch ? 0 : tall) < (g.touch ? 8 : 4) || (g.touch && tall > far)) return;
        el.setPointerCapture(g.pid);
        const z = g.hit?.zone;
        if (g.hit && (z === "left" || z === "right") && !strip.grid) {
          const id = g.hit.id, i = strip.indexOf(id); strip.focus = i; strip.cols[i].active = strip.cols[i].wins.indexOf(id);
          held = { kind: "edge", id, col: strip.cols[i], side: z === "right" ? 1 : -1, start: strip.width(strip.cols[i]), scroll: strip.scroll, snap: null }; el.dataset.hold = "edge";
        } else if (g.hit && z === "bar" && g.tab === null && !strip.grid) { lift(g.hit.id, g.x, g.y); el.dataset.hold = "lift"; }
        else { held = { kind: "slide" }; el.dataset.hold = "slide"; g.lx = x; return; }
      }
      g.lx = x; g.trail.push([e.timeStamp, x]);
      while (g.trail.length > 2 && e.timeStamp - g.trail[0][0] > 90) g.trail.shift();
      if (held.kind === "slide") slide(-dx); else if (held.kind === "lift") carry(x, y); else pull(x);
    };
    const up = (e: PointerEvent) => {
      if (!grip || e.pointerId !== grip.pid) return;
      if (held.kind !== "wait") return let_go(true);
      const { hit, tab } = grip;
      grip = null;
      if (tab !== null) { strip.pick(tab); return show(same(`${name(tab)} is in front.`, "focus-down")); }
      if (!hit) return;
      if (hit.zone === "close") return shut(hit.id);
      const was = strip.focus, row = strip.column?.active ?? 0, on = strip.current;
      if (hit.zone === "zoom") { strip.pick(hit.id); strip.full(); return show({ text: width(), how: "In the app, press", keys: keys("full-width") }); }
      if (on === hit.id) return show();
      strip.pick(hit.id);
      const d = strip.focus - was, r = (strip.column?.active ?? 0) - row, cell = strip.grid ? strip.shown.indexOf(hit.id) : strip.focus;
      show(same(`${name(hit.id)} is in focus.`, !strip.grid && !d ? (r > 0 ? "focus-down" : "focus-up") : !strip.grid && Math.abs(d) === 1 ? (d > 0 ? "focus-right" : "focus-left") : `jump-${cell + 1}`));
    };
    const cancel = (e: PointerEvent) => { if (grip && e.pointerId === grip.pid) let_go(); };
    let hot: HTMLElement | null = null;
    const point = (x: number, y: number) => {
      const h = scene.hit(x, y, 7), w = h ? scene.wins.get(h.id)!.el : null;
      if (hot && hot !== w) delete hot.dataset.hot;
      hot = w;
      if (w && h) { if (h.zone === "close" || h.zone === "zoom") w.dataset.hot = h.zone; else delete w.dataset.hot; }
      const zone = strip.grid && h?.zone !== "close" && h?.zone !== "zoom" ? "body" : h?.zone ?? "";
      if (el.dataset.zone !== zone) el.dataset.zone = zone;
    };
    const leave = () => { if (hot) delete hot.dataset.hot; hot = null; };

    const wheel = (e: WheelEvent) => {
      const held = e.altKey && area.contains(document.activeElement), d = (held || e.shiftKey) && Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (e.ctrlKey || !d || (!held && !e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY)) || !strip.cols.length) return;
      e.preventDefault(); touch();
      if (grip) return;
      slide(d * (e.deltaMode ? 24 : 1));
      resting = window.setTimeout(() => land(0), 110);
    };
    const press = (e: KeyboardEvent) => {
      delete el.dataset.mouse;
      if (e.key === "Escape" && held.kind !== "wait") { e.preventDefault(); return let_go(); }
      const bare = !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey;
      if (bare && e.target === el && (e.code === "Delete" || e.code === "Backspace") && strip.current !== undefined) { e.preventDefault(); return shut(strip.current); }
      const hit = ACTIONS.find(a => {
        const c = KEYS.get(a.id)!;
        if (code(c.key) !== e.code) return false;
        return (bare && e.target === el && a.id.startsWith("focus-") && e.code.startsWith("Arrow")) || (e.ctrlKey === c.mods.includes("ctrl") && e.altKey === c.mods.includes("alt") && e.shiftKey === c.mods.includes("shift") && e.metaKey === c.mods.includes("cmd"));
      });
      if (!hit || ["float", "raise-floating", "next-display"].includes(hit.id)) return;
      e.preventDefault(); run(hit.id);
    };

    // The mini-map: press or drag it to move the screen along the row.
    let onMap = false;
    const seek = (e: PointerEvent) => { const b = mini.getBoundingClientRect(), v = ((e.clientX - b.left) / reach) * span.value - strip.view / 2 + Math.min(0, strip.bounds()[0]), [lo, hi] = strip.bounds(); if (strip.grid) { strip.leave(); show(); } scene.scroll.glide(Math.min(Math.max(v, lo), hi)); strip.scroll = scene.scroll.target; if (calm()) scene.finish(); scene.wake(); };
    const mapDown = (e: PointerEvent) => { if (e.button || !strip.cols.length) return; touch(); let_go(); onMap = true; mini.setPointerCapture(e.pointerId); seek(e); };
    const mapMove = (e: PointerEvent) => { if (onMap) seek(e); };
    const mapUp = () => { if (!onMap) return; onMap = false; const to = strip.scroll; strip.land(to); show({ text: "The app shows this map while you move along the row." }); };

    const fit = new ResizeObserver(() => {
      const W = el.clientWidth, H = el.clientHeight;
      if (!W || !H || (small !== null && W === strip.W && H === strip.H)) return;
      let_go();
      const tight = W < 640, tall = strip.tall;
      strip.W = W; strip.H = H; reach = mini.clientWidth;
      if (tight !== small) {
        const had = small === null ? [0, 1, 2, 3] : strip.order; small = tight; strip.presets = tight ? NARROW : PRESETS;
        const fresh = new Strip(W, H); for (const id of had) fresh.insert(id, { r: (tight ? SMALL : LARGE)[id] });
        strip.leave(); strip.cols = fresh.cols; strip.focus = 0; strip.scroll = 0;
      } else for (const c of strip.cols) if ("p" in c.width) c.width.p *= strip.tall / tall;
      strip.reveal(); scene.scale(1, strip.tall); show(null, false);
    });
    fit.observe(el);
    const seen = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; seen.disconnect(); if (!calm()) intro = window.setTimeout(() => { strip.run("focus-right"); show(); intro = window.setTimeout(() => { strip.run("focus-right"); show(); }, 900); }, 600); }, { threshold: 0.6 });
    seen.observe(el);
    el.addEventListener("blur", () => delete el.dataset.mouse);
    const live = () => setLook(l => ({ ...l, live: area.contains(document.activeElement) }));
    const off = new AbortController(), o = { signal: off.signal };
    el.addEventListener("pointerdown", down, o); el.addEventListener("pointermove", move, o); el.addEventListener("pointerup", up, o); el.addEventListener("pointercancel", cancel, o); el.addEventListener("pointerleave", leave, o);
    el.addEventListener("wheel", wheel, { passive: false, ...o }); area.addEventListener("keydown", press, o);
    area.addEventListener("focusin", live, o); area.addEventListener("focusout", () => setTimeout(live), o);
    mini.addEventListener("pointerdown", mapDown, o); mini.addEventListener("pointermove", mapMove, o); mini.addEventListener("pointerup", mapUp, o); mini.addEventListener("pointercancel", mapUp, o);
    return () => { off.abort(); fit.disconnect(); seen.disconnect(); touch(); cancelAnimationFrame(pan); scene.stop(); };
  }, [shots]);
  // A tab bar that has just appeared needs its place.
  useLayoutEffect(() => { stage.current?.wake(); }, [look.tabs]);

  const { hint, grid } = look, chips: [string, string][] = [["cycle-width", "Next width"], ["full-width", "Full width"], look.stacked ? ["unstack", "Unstack"] : ["stack", "Stack"], ["tabs", "Tabs"]];
  return (
    <section id="try" className="section overflow-x-clip">
      <div className="shell text-center">
        <h2 className="title-section">Take it for a <em>ride</em></h2>
        <p className="lead mx-auto mt-4 max-w-[46ch]">Slide the windows, drag them, resize them. After each move you see the shortcut that does it in the app.</p>
      </div>
      <div ref={all} className="mt-10 md:mt-12">
        <div className="relative mx-auto w-[calc(100%-20px)] max-w-[1640px] overflow-clip rounded-panel bg-[#2a2f63] bg-cover bg-[50%_70%] shadow-panel has-[[data-stage]:focus-visible:not([data-mouse])]:outline-2 has-[[data-stage]:focus-visible:not([data-mouse])]:outline-offset-4 has-[[data-stage]:focus-visible:not([data-mouse])]:outline-deep md:w-[calc(100%-48px)]" style={{ backgroundImage: `url(${asset("/scene/dusk.webp")})` }}>
          <div ref={root} data-stage="" role="application" tabIndex={0} aria-label="A strip of windows. The arrow keys move focus, Delete closes a window, and the shortcuts from the app work here." className="group/stage relative h-[clamp(400px,min(45vw,62svh),680px)] touch-pan-y outline-none select-none data-[hold=edge]:cursor-ew-resize! data-[hold=lift]:cursor-grabbing! data-[hold=slide]:cursor-grabbing! data-[zone=bar]:cursor-grab data-[zone=close]:cursor-pointer data-[zone=left]:cursor-ew-resize data-[zone=right]:cursor-ew-resize data-[zone=zoom]:cursor-pointer data-[zone='']:cursor-grab">
            <Ring />
            {APPS.map((a, i) => <Window key={a.key} id={i} app={i} shots={shots} lights />)}
            {look.tabs.map(t => (
              <div key={t.ids[0]} data-tabs={t.active} className="absolute top-0 left-0 z-[4] flex h-[26px] gap-1 opacity-0">
                {t.ids.map(id => <span key={id} data-tab={id} className={`flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[12px] ${id === t.active ? "bg-deep font-medium text-white" : "bg-[#171b24] text-white/75 hover:text-white"}`}><Icon app={id} size={15} /><span className="truncate">{APPS[id].title}</span></span>)}
              </div>
            ))}
            <span ref={drop} aria-hidden className="pointer-events-none absolute top-0 left-0 z-[5] rounded-xl bg-accent/70 opacity-0 ring-2 ring-white/70 transition-opacity duration-150 ring-inset" />
            <span ref={badge} aria-hidden className="pointer-events-none absolute top-0 left-0 z-10 rounded-full bg-ink px-3 py-1.5 text-[13px] leading-none font-medium whitespace-nowrap text-white tabular-nums opacity-0 shadow-lg transition-opacity duration-150 data-on:bg-accent" />
            {!look.open.includes(true) && <p className="absolute inset-0 grid place-items-center text-center font-display text-[26px] text-white">Nothing is open. Pick an app below.</p>}
          </div>
          <div className="relative flex justify-center pt-1 pb-3">
            <div className="flex items-center gap-1.5 rounded-[20px] bg-white/18 sm:gap-2 p-1.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.22)]">
              {APPS.map((a, i) => (
                <button key={a.key} type="button" onClick={() => open.current(i)} aria-label={look.open[i] ? `Focus ${a.name}` : `Open ${a.name}`} title={a.name} className="group/app relative h-11 w-10 rounded-[12px] sm:w-11 outline-offset-2 transition-transform duration-300 ease-spring hover:-translate-y-1 focus-visible:outline-white active:scale-90 md:w-14">
                  <span className={`block h-full overflow-hidden rounded-[12px] bg-tint bg-[length:118%_auto] bg-left-top bg-no-repeat shadow-[0_0_0_0.5px_rgb(0_0_0/0.4)] transition-opacity duration-300 ${look.open[i] ? "" : "opacity-45"}`} style={shots[a.key].src ? { backgroundImage: `url(${shots[a.key].src})` } : undefined} />
                  <span className="absolute -right-1 -bottom-1"><Icon app={i} size={20} /></span>
                  <span className={`absolute -bottom-[5px] left-1/2 size-1 -translate-x-1/2 rounded-full bg-white transition-opacity ${look.open[i] ? "" : "opacity-0"}`} />
                </button>
              ))}
              <span className="mx-1 h-8 w-px bg-white/25" />
              <div ref={map} aria-hidden className="relative h-11 w-[104px] shrink-0 cursor-ew-resize touch-none overflow-hidden rounded-[10px] bg-black/25 sm:w-[132px]">
                <div className="absolute inset-x-0 top-[9px]">
                  {APPS.map(a => <span key={a.key} data-block="" className="absolute top-0 left-px size-[100px] origin-top-left rounded-[14px] bg-white/45 transition-[opacity,background-color] duration-200 data-on:bg-accent" />)}
                </div>
                <span data-port="" className="absolute inset-y-[3px] left-0 rounded-[8px] shadow-[inset_0_0_0_2px_#fff]" />
              </div>
            </div>
          </div>
        </div>

        <div className="shell">
          <p role="status" className="mx-auto mt-6 flex min-h-[62px] flex-wrap content-center items-center justify-center gap-x-3 gap-y-1.5 text-center text-[17px] text-ink sm:min-h-8">
            <span>{hint.text}</span>
            {hint.keys && <span className="inline-flex items-center gap-2 text-body">{hint.how}<Keys keys={hint.keys} />{hint.more}</span>}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-x-1.5 gap-y-2 sm:gap-x-2">
            {chips.map(([id, label], i) => <button key={i} type="button" onClick={() => act.current(id)} className="chip max-sm:px-2.5 max-sm:text-[14px]">{label}</button>)}
            <span role="group" aria-label="Layouts" className="flex flex-wrap justify-center gap-2 sm:ml-3">
              {(["2", "3", "4"] as Shape[]).map(g => <button key={g} type="button" aria-pressed={grid === g} aria-label={`Lay out ${g} windows`} onClick={() => act.current(`layout-${g}`)} className="chip"><Cells shape={g} />{g}</button>)}
              <button type="button" aria-pressed={!grid} onClick={() => act.current("layout-strip")} className="chip">Strip</button>
            </span>
          </div>
          <p className={`mt-4 text-center text-[14px] text-quiet transition-opacity pointer-coarse:hidden ${look.live ? "" : "opacity-0"}`}>The app&rsquo;s shortcuts work here while the strip has focus.</p>
          <p className="mx-auto mt-2 max-w-[64ch] text-center text-[14px] text-quiet">Three extras are only in this demo: dropping a window on another to stack it, the green button for full width, and edges that snap.</p>
        </div>
      </div>
    </section>
  );
}

const Cells = ({ shape }: { shape: Shape }) => (
  <svg aria-hidden viewBox="0 0 18 13" className="h-[13px] w-[18px]">{CELLS[shape].map((c, i) => <rect key={i} x={c.x * 18 + 0.75} y={c.y * 13 + 0.75} width={c.w * 18 - 1.5} height={c.h * 13 - 1.5} rx={1.6} fill="currentColor" opacity={0.7} />)}</svg>
);
