"use client";
import { useEffect, useRef, useState } from "react";
import type { Media } from "@/lib/media";
import { Stage, calm, mix, out } from "@/lib/pane";
import { Strip, type Grid } from "@/lib/strip";
import { Keys } from "./keys";
import { PaneView } from "./pane";

const MOVE = 560;

/** The strip itself, as wide as the page. Drag it, click a window, use the arrow keys or scroll sideways. */
export function TryStrip({ shots, names }: { shots: Media[]; names: string[] }) {
  const desk = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), act = useRef<(what: string) => void>(() => {});
  const [said, setSaid] = useState(""), [state, setState] = useState({ grid: "", tabbed: false, stacked: false });

  useEffect(() => {
    const el = desk.current!, tabbar = bar.current!, strip = new Strip(shots.map(s => s.width / s.height));
    const stage = new Stage([...el.querySelectorAll<HTMLElement>(".pane")], shots);
    let hold: { id: number; x: number; from: number; moved: boolean; v: number; lx: number; lt: number; hit: Element } | null = null, settling = 0, intro = 0, barAt: number | null = null;

    const render = (ms = MOVE, ease?: (t: number) => number) => {
      if (calm()) ms = 0;
      const { rects, bar: b } = strip.places(), on = strip.current;
      stage.panes.forEach((p, id) => {
        const c = strip.cols.find(c => c.wins.includes(id))!, under = !strip.grid && c.tabbed && c.wins[c.active] !== id;
        p.el.toggleAttribute("data-on", id === on); p.el.style.zIndex = id === on ? "3" : under ? "1" : "2";
      });
      stage.move(rects, ms, ease);
      if (b) {
        const ids = b.column.wins;
        if (tabbar.dataset.of !== ids.join()) { tabbar.dataset.of = ids.join(); tabbar.replaceChildren(...ids.map(id => Object.assign(document.createElement("span"), { textContent: names[id], className: "grid flex-1 place-items-center rounded-key text-[13px] font-medium data-on:bg-panel data-on:text-ink data-on:shadow-[0_1px_3px_rgb(16_19_26/.16)]" }))); }
        [...tabbar.children].forEach((t, i) => t.toggleAttribute("data-on", i === b.column.active));
        tabbar.style.width = `${b.w}px`;
        tabbar.style.transition = `opacity .3s${ms && barAt !== null ? `, transform ${ms}ms cubic-bezier(.65,0,.35,1)` : ""}`;
        tabbar.style.transform = `translate3d(${b.x}px,${strip.gap}px,0)`;
        barAt = b.x;
      } else barAt = null;
      tabbar.style.opacity = b ? "1" : "0"; tabbar.style.pointerEvents = b ? "" : "none";
    };
    const tell = () => { setSaid(`${names[strip.current]} has focus.`); setState({ grid: strip.grid ?? "", tabbed: strip.column.tabbed, stacked: strip.column.wins.length > 1 }); };
    const touch = () => clearTimeout(intro);
    const done = () => { touch(); render(); tell(); };

    act.current = what => {
      switch (what) {
        case "left": strip.arrow(-1, 0); break;
        case "right": strip.arrow(1, 0); break;
        case "width": strip.step(1); break;
        case "stack": if (strip.column.wins.length > 1) strip.unstack(); else strip.stack(); break;
        case "tabs": strip.tabs(); break;
        case "lay": if (strip.grid) strip.leave(); else strip.lay("4"); break;
      }
      done();
    };

    const settle = (push: number) => {
      const goal = strip.scroll + push, near = strip.cols.map((_, i) => i).sort((a, b) => Math.abs(strip.middle(a) - goal) - Math.abs(strip.middle(b) - goal) || Math.abs(a - strip.focus) - Math.abs(b - strip.focus))[0];
      strip.focus = near; strip.centre(); render(MOVE, out); tell();
    };
    const slide = (s: number) => { strip.scroll = s; render(0); };

    const down = (e: PointerEvent) => { if (e.button) return; touch(); hold = { id: e.pointerId, x: e.clientX, from: strip.scroll, moved: false, v: 0, lx: e.clientX, lt: e.timeStamp, hit: e.target as Element }; };
    const drag = (e: PointerEvent) => {
      if (!hold || e.pointerId !== hold.id) return;
      const dx = e.clientX - hold.x;
      if (!hold.moved) { if (Math.abs(dx) < 5 || strip.grid) return; hold.moved = true; hold.x = e.clientX; el.setPointerCapture(e.pointerId); el.dataset.held = ""; return; }
      const dt = Math.max(1, e.timeStamp - hold.lt);
      hold.v = mix(hold.v, (hold.lx - e.clientX) / dt, 0.4); hold.lx = e.clientX; hold.lt = e.timeStamp;
      slide(strip.rubber(hold.from - dx));
    };
    const up = (e: PointerEvent) => {
      if (!hold || e.pointerId !== hold.id) return;
      const h = hold; hold = null; delete el.dataset.held;
      if (h.moved) return settle(e.timeStamp - h.lt < 80 ? Math.max(-strip.W / 3, Math.min(strip.W / 3, h.v * 260)) : 0);
      const tab = [...tabbar.children].indexOf(h.hit), id = tab >= 0 ? strip.cols.find(c => c.tabbed)!.wins[tab] : stage.panes.findIndex(p => p.el.contains(h.hit));
      if (id >= 0) { strip.pick(id); done(); }
    };
    const cancel = () => { if (hold?.moved) settle(0); hold = null; delete el.dataset.held; };
    const wheel = (e: WheelEvent) => {
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      if (Math.abs(dx) <= Math.abs(e.shiftKey ? 0 : e.deltaY) || e.ctrlKey) return;
      e.preventDefault(); touch();
      if (strip.grid) return;
      slide(strip.rubber(strip.scroll + dx * (e.deltaMode ? 24 : 1)));
      clearTimeout(settling); settling = window.setTimeout(() => settle(0), 130);
    };
    const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const press = (e: KeyboardEvent) => {
      const a = ARROWS[e.code], both = e.ctrlKey && e.altKey && !e.metaKey;
      if (a) { if (e.metaKey) return; strip.arrow(...a); }
      else if (both && e.code === "KeyR") strip.step(e.shiftKey ? -1 : 1);
      else if (both && e.code === "KeyF") strip.full();
      else if (both && e.code === "KeyS") { if (e.shiftKey) strip.unstack(); else strip.stack(); }
      else if (both && e.code === "KeyT") strip.tabs();
      else if (e.ctrlKey && e.metaKey && /^Digit[234]$/.test(e.code)) strip.lay(e.code[5] as Grid);
      else if (e.ctrlKey && e.metaKey && e.code === "Backslash") { if (strip.grid) strip.leave(); }
      else return;
      e.preventDefault(); done();
    };

    const fit = new ResizeObserver(() => { const W = el.clientWidth, H = el.clientHeight; if (!W || (W === strip.W && H === strip.H)) return; strip.size(W, H); stage.tall = H - 2 * strip.gap; render(0); });
    fit.observe(el);
    // Slides one window along the first time you reach it, to show that it moves.
    const seen = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; seen.disconnect(); if (!calm()) intro = window.setTimeout(() => { strip.go(1); render(600); tell(); }, 500); }, { threshold: 0.6 });
    seen.observe(el);
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", drag); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", cancel);
    el.addEventListener("wheel", wheel, { passive: false }); el.addEventListener("keydown", press);
    return () => {
      fit.disconnect(); seen.disconnect(); stage.stop(); clearTimeout(settling); clearTimeout(intro);
      el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", drag); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", cancel);
      el.removeEventListener("wheel", wheel); el.removeEventListener("keydown", press);
    };
  }, [shots, names]);

  const tool = (what: string, label: string, keys: string[]) => (
    <button type="button" onClick={() => act.current(what)} className="flex h-12 items-center justify-between gap-3 rounded-control bg-panel px-4 text-[15px] font-medium text-ink shadow-[0_0_0_1px_rgb(16_19_26/0.09)] transition-[background-color,transform] duration-200 hover:bg-white active:scale-[0.98]">
      {label}<Keys keys={keys} className="max-sm:hidden" />
    </button>
  );

  return (
    <>
      <div ref={desk} role="group" tabIndex={0} aria-label={`A strip of ${names.length} windows. Use the arrow keys to move between them.`} className="relative mt-12 h-[clamp(320px,41vw,600px)] w-full touch-pan-y cursor-grab overflow-x-clip outline-offset-[-4px] select-none data-held:cursor-grabbing [--corner:10px]">
        {shots.map((s, i) => <PaneView key={i} shot={s} name={names[i]} />)}
        <div ref={bar} aria-hidden className="absolute top-0 left-0 flex h-8 gap-1 rounded-control bg-white/60 p-1 opacity-0" />
      </div>
      <div className="shell mt-6 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:justify-center">
        {tool("width", "Next width", ["ctrl", "alt", "r"])}
        {tool("stack", state.stacked ? "Unstack" : "Stack", state.stacked ? ["ctrl", "alt", "shift", "s"] : ["ctrl", "alt", "s"])}
        {tool("tabs", state.tabbed ? "Untab" : "Tabs", ["ctrl", "alt", "t"])}
        {tool("lay", state.grid ? "Back to the strip" : "See all four", state.grid ? ["ctrl", "cmd", "\\"] : ["ctrl", "cmd", "4"])}
      </div>
      <p className="sr-only" role="status">{said}</p>
    </>
  );
}
