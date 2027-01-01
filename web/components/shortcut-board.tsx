"use client";
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { type Line, NAMES, play, spots, start } from "@/lib/line";
import { calm } from "@/lib/pane";
import { ACTIONS, SECTIONS, STYLES, code, keysOf, spoken, type Mod, type StyleId } from "@/lib/shortcuts";
import { Body, CABINS, Clouds, Hanger, Wire } from "./cabin";
import { Glyph } from "./glyph";
import { Keys } from "./keys";

// A US Mac keyboard: [code, label, width in quarter keys].
const letters = (s: string): [string, string, number][] => [...s].map(c => [`Key${c}`, c, 4]);
const ROWS: [string, string, number][][] = [
  [["Backquote", "`", 4], ...[..."1234567890"].map(d => [`Digit${d}`, d, 4] as [string, string, number]), ["Minus", "-", 4], ["Equal", "=", 4], ["Backspace", "delete", 6]],
  [["Tab", "tab", 6], ...letters("QWERTYUIOP"), ["BracketLeft", "[", 4], ["BracketRight", "]", 4], ["Backslash", "\\", 4]],
  [["CapsLock", "caps", 7], ...letters("ASDFGHJKL"), ["Semicolon", ";", 4], ["Quote", "'", 4], ["Enter", "return", 7]],
  [["ShiftLeft", "⇧", 9], ...letters("ZXCVBNM"), ["Comma", ",", 4], ["Period", ".", 4], ["Slash", "/", 4], ["ShiftRight", "⇧", 9]],
  [["Fn", "fn", 4], ["ControlLeft", "⌃", 4], ["AltLeft", "⌥", 4], ["MetaLeft", "⌘", 5], ["Space", "", 20], ["MetaRight", "⌘", 5], ["AltRight", "⌥", 4], ["ArrowLeft", "←", 4], ["Arrows", "", 4], ["ArrowRight", "→", 4]],
];
const MODS: Record<Mod, string> = { ctrl: "ControlLeft", alt: "AltLeft", shift: "ShiftLeft", cmd: "MetaLeft" };
/** The right-hand modifiers count as the left ones. */
const side = (c: string) => c.replace(/^(Control|Alt|Shift|Meta)Right$/, "$1Left");
/** What it plays by itself until someone takes over. */
const TOUR = ["focus-right", "focus-right", "cycle-width", "stack", "tabs", "unstack", "move-left", "float", "float", "layout-2+1", "layout-6", "layout-strip", "map", "tuck", "tuck", "setup-1", "match-widths", "jump-9", "focus-first"];
/** Things you do with the pointer. `as` is the action that looks the same. */
const HAND: { id: string; as: string; title: string; how: React.ReactNode }[] = [
  { id: "hand-scroll", as: "slide", title: "Slide the row", how: <><Keys keys={["alt"]} /> and two fingers</> },
  { id: "hand-wheel", as: "focus-right", title: "One column at a time", how: <><Keys keys={["alt"]} /> and a mouse wheel</> },
  { id: "hand-title", as: "move-right", title: "Reorder", how: "Drag a title bar sideways" },
  { id: "hand-tabs", as: "stack", title: "Share a place", how: "Drop it on another window" },
  { id: "hand-top", as: "layout-2+1", title: "Pick a layout", how: "Drag to the top" },
  { id: "hand-edge", as: "cycle-width", title: "Any width you like", how: "Drag a window edge" },
];

function Keyboard({ lit, down, used, next, pick }: { lit: Set<string>; down: Set<string>; used: Set<string>; /** While modifiers are held: the keys that finish a shortcut. */ next: Set<string> | null; pick: (code: string) => void }) {
  const look = (c: string) => `grid place-items-center border-[max(1.2px,.22cqw)] border-[#2a2140] transition-[background-color,color,translate,box-shadow] duration-150 ${down.has(c) ? "translate-y-[.45cqw] shadow-none" : "shadow-[0_.45cqw_0_#2a2140]"} ${lit.has(c) ? "bg-deep text-white" : down.has(c) || next?.has(c) ? "bg-[#ffc54d] text-[#2a2140]" : !next && used.has(c) ? "bg-[#fdf6e6] text-[#2a2140]" : "bg-[#d5daec] text-[#6b6f96]"} ${used.has(c) ? "cursor-pointer hover:translate-y-[.2cqw] hover:bg-[#ffe3a6] hover:text-[#2a2140]" : ""}`;
  const round = "rounded-[min(8px,1.1cqw)]";
  return (
    <div aria-hidden className="@container rounded-[0_0_30px_30px] border-[3px] border-t-0 border-[#2a2140] bg-linear-to-b from-[#7d83b4] to-[#a9aed3] px-[2.2%] pt-[1.8%] pb-[2.6%] shadow-[0_34px_50px_-30px_rgb(24_24_70/.7)] select-none">
      <div className="grid gap-[1.25cqw] text-[clamp(9px,2.05cqw,16px)] leading-none font-semibold">
        {ROWS.map((row, r) => (
          <div key={r} className="grid grid-cols-[repeat(58,1fr)] [--gap:1.1cqw]">
            {row.map(([c, label, w]) => c === "Arrows" ? (
              <span key={c} className="mx-[calc(var(--gap)/2)] grid gap-[.5cqw]" style={{ gridColumn: `span ${w}` }}>{(["ArrowUp", "ArrowDown"] as const).map(k => <span key={k} onClick={() => pick(k)} className={`rounded-[min(5px,.7cqw)] text-[.72em] ${look(k)}`}>{k === "ArrowUp" ? "↑" : "↓"}</span>)}</span>
            ) : (
              <span key={c} onClick={() => pick(c)} className={`mx-[calc(var(--gap)/2)] h-[5.4cqw] ${round} ${look(c)} ${label.length > 1 ? "text-[0.72em] max-sm:text-transparent!" : ""}`} style={{ gridColumn: `span ${w}` }}>{label}</span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const MOVE = "transition-[left,top,width,height,opacity] duration-[560ms] ease-spring";
/** The Mac's screen: nine cabins that do what the shortcut does. */
function Screen({ line, title, keys, go }: { line: Line; title: string; keys: React.ReactNode; go: (column: number) => void }) {
  const root = useRef<HTMLDivElement>(null), before = useRef(line), places = spots(line);
  // Cabins swing a little when the row slides under them.
  useEffect(() => {
    const far = line.scroll - before.current.scroll, by = Math.max(-1, Math.min(1, far)) || (line.on !== before.current.on ? 0.25 : 0); before.current = line;
    if (calm() || !by) return;
    root.current!.querySelectorAll<HTMLElement>("[data-swing]").forEach((el, i) => el.animate([{ rotate: "0deg" }, { rotate: `${by * 5}deg`, offset: 0.22 }, { rotate: `${by * -2.6}deg`, offset: 0.5 }, { rotate: `${by}deg`, offset: 0.76 }, { rotate: "0deg" }], { duration: 1300, delay: i * 22, easing: "ease-in-out" }));
  }, [line]);
  return (
    <div className="relative rounded-[26px_26px_0_0] border-[3px] border-[#2a2140] bg-[#15131f] p-[10px] pb-[12px]">
      <div ref={root} aria-hidden className="relative isolate h-[clamp(230px,30vw,300px)] overflow-hidden lg:h-[clamp(200px,calc(100dvh-460px),390px)] rounded-[14px] bg-linear-to-b from-[#2f56b8] via-[#6496e4] via-55% to-[#cfe2f7] [contain:strict]">
        <Clouds scene="day" art="mid" className="bottom-[-34%] h-[76%] transition-[background-position] duration-[900ms] ease-out" style={{ backgroundPositionX: -line.scroll * 60 }} />
        <Wire className="top-[14px]" />
        <div className="absolute inset-x-1 top-[14px] bottom-[58px]">
          {places.map((s, i) => {
            const c = CABINS[i % CABINS.length], on = line.on === i;
            if (!s) return <span key={i} className={`absolute top-[46px] h-[60%] w-1/4 opacity-0 ${MOVE}`} style={{ left: "125%" }} />;
            return (
              <span key={i} onClick={() => { const c = line.cols.findIndex(c => c.wins.includes(i)); if (c >= 0) go(c); }} className={`absolute cursor-pointer ${MOVE} ${s.hidden ? "opacity-0" : ""}`} style={{ left: `${s.x * 100}%`, width: `${s.w * 100}%`, top: `calc(44px + (100% - 44px) * ${s.y})`, height: `calc((100% - 44px) * ${s.h})`, zIndex: s.z }}>
                <span data-swing="" className="absolute inset-x-[4px] inset-y-0 origin-[50%_-36px]">
                  <span className={`absolute inset-x-0 -top-[44px] transition-opacity duration-300 ${s.kind === "hang" || s.kind === "grid" ? "" : "opacity-0"}`}><Hanger /></span>
                  <span className={`absolute inset-x-0 -top-[7px] flex justify-around px-[18%] transition-opacity duration-300 ${s.kind === "under" ? "" : "opacity-0"}`}>{[0, 1].map(k => <i key={k} className="h-[10px] w-[9px] border-x-[2.6px] border-[#2a2140] bg-[#6b6f96]" />)}</span>
                  <Balloons className={`transition-[opacity,scale] duration-500 ease-spring ${s.kind === "float" ? "" : "scale-50 opacity-0"}`} />
                  <span className={`absolute inset-0 bottom-[7px] rounded-[17px_17px_26px_26px] transition-shadow duration-300 ${on ? "shadow-[0_0_0_4px_var(--color-accent),0_18px_26px_-12px_rgb(24_24_70/.6)]" : "shadow-[0_16px_22px_-14px_rgb(24_24_70/.55)]"}`}><Body {...c} day name={NAMES[i]} tabs={s.tabs?.map(w => NAMES[w])} /></span>
                </span>
              </span>
            );
          })}
        </div>
        <Clouds scene="day" art="front" className="bottom-[-14%] z-10 h-[34%] transition-[background-position] duration-[900ms] ease-out" style={{ backgroundPositionX: -line.scroll * 150 - 300 }} />
        <span className="absolute inset-x-0 bottom-3 z-20 flex justify-center px-3"><span className="flex min-w-0 items-center gap-2 rounded-full border-[2.4px] border-[#2a2140] bg-white py-1.5 pr-2 pl-3.5 text-[14px] sm:gap-3 sm:pr-2.5 sm:pl-4 sm:text-[15px] font-semibold text-ink"><span className="truncate">{title}</span><span className="flex shrink-0 items-center gap-1.5 text-[14px] font-medium">{keys}</span></span></span>
      </div>
    </div>
  );
}
const Balloons = ({ className }: { className: string }) => (
  <svg viewBox="0 0 80 74" width="80" height="74" className={`absolute -top-[66px] left-1/2 origin-bottom -translate-x-1/2 ${className}`} fill="none" stroke="#2a2140" strokeWidth="2.4" strokeLinejoin="round">
    <path d="M26 40 38 72M54 36 42 72" strokeWidth="1.8" /><path d="M26 6c10 0 16 7 16 16 0 9-9 17-16 19-7-2-16-10-16-19C10 13 16 6 26 6z" fill="#f2452d" /><path d="M55 2c10 0 16 7 16 16 0 9-9 17-16 19-7-2-16-10-16-19 0-9 6-16 16-16z" fill="#ffc54d" /><path d="M17 18c1-4 4-6 7-7M46 14c1-4 4-6 7-7" stroke="#fff" strokeLinecap="round" />
  </svg>
);

export function ShortcutBoard() {
  const [style, setStyle] = useState<StyleId>("arrows"), [now, setNow] = useState("focus-right"), [line, setLine] = useState<Line>(() => start()), [text, setText] = useState(""), [held, setHeld] = useState<Set<string>>(new Set()), [push, setPush] = useState(false), [said, setSaid] = useState("");
  const query = useDeferredValue(text.trim().toLowerCase()), root = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null), mac = useRef<HTMLDivElement>(null), pill = useRef<HTMLSpanElement>(null), state = useRef(line), timers = useRef<number[]>([]), quiet = useRef(0), wait = useRef(0);

  const rows = useMemo(() => ACTIONS.map(a => { const c = a.chord(style), keys = keysOf(c); return { ...a, keys, codes: [...c.mods.map(m => MODS[m]), code(c.key)], find: `${a.title} ${a.section} ${a.id} ${spoken(keys)}`.toLowerCase() }; }), [style]);
  const shown = rows.filter(r => query.split(/\s+/).every(w => r.find.includes(w))), used = useMemo(() => new Set(rows.flatMap(r => r.codes)), [rows]);
  const hand = HAND.find(h => h.id === now), row = rows.find(r => r.id === now), lit = useMemo(() => new Set(row?.codes ?? (now === "hand-scroll" || now === "hand-wheel" ? ["AltLeft"] : [])), [row, now]);
  const about = STYLES.find(s => s.id === style)!;

  const mods = Object.values(MODS).filter(m => held.has(m)), fits = (codes: string[]) => mods.every(m => codes.includes(m)), next = mods.length ? new Set(rows.filter(r => fits(r.codes)).flatMap(r => r.codes)) : null;

  /** Presses the keys and plays the action. When there is nothing to do it on, a fitting row comes first. */
  const run = (id: string, by: "you" | "scroll" | "tour" = "you") => {
    if (by !== "tour") quiet.current = performance.now() + 14000;
    if (by === "you") { setSaid(HAND.find(h => h.id === id)?.title ?? ACTIONS.find(a => a.id === id)!.title); }
    timers.current.forEach(clearTimeout); timers.current = [];
    const steps = play(state.current, HAND.find(h => h.id === id)?.as ?? id), show = (l: Line) => { state.current = l; setLine(l); };
    const last = () => { setPush(true); show(steps.at(-1)!); timers.current.push(window.setTimeout(() => setPush(false), 260)); };
    setNow(id);
    if (steps.length > 1) { show(steps[0]); timers.current.push(window.setTimeout(last, calm() ? 0 : 620)); } else last();
  };
  const latest = useRef(run); useEffect(() => { latest.current = run; });
  /** A key plays the shortcuts that use it, one after another. */
  const pick = (c: string) => { const uses = rows.filter(r => r.codes.at(-1) === c || (Object.values(MODS).includes(c) && r.codes.includes(c))); if (uses.length) run(uses[(uses.findIndex(r => r.id === now) + 1) % uses.length].id); };

  useEffect(() => {
    const on = timers.current; let timer = 0, at = 0;
    if (calm()) return;
    const seen = new IntersectionObserver(([e]) => { clearInterval(timer); if (e.isIntersecting) timer = window.setInterval(() => { if (performance.now() > quiet.current && !document.hidden && scrollY < 200) latest.current(TOUR[at++ % TOUR.length], "tour"); }, 2300); }, { threshold: 0.4 });
    seen.observe(root.current!);
    return () => { clearInterval(timer); seen.disconnect(); on.forEach(clearTimeout); };
  }, []);
  // Scrolling plays the shortcut that reaches the reading line. A mouse resting on the list picks for itself.
  useEffect(() => {
    if (calm()) return;
    const box = list.current!, mouse = matchMedia("(hover: hover)"); let raf = 0, timer = 0, was = "";
    const near = () => {
      raf = 0;
      if (scrollY < 60 || (mouse.matches && box.matches(":hover")) || box.querySelector(":focus-visible")) return;
      // Beside the Mac, the line moves down as the list runs out, so the last rows play before the Mac leaves.
      const m = mac.current!.getBoundingClientRect(), g = mac.current!.parentElement!.getBoundingClientRect(), p = Math.max(0, Math.min(1, (88 - g.top) / Math.max(1, g.height - m.height)));
      const line = innerWidth < 1024 ? innerHeight * 0.68 : innerHeight * 0.46 * (1 - p) + (m.height + 10) * p; let best = "", gap = 60;
      box.querySelectorAll<HTMLElement>("[data-row]").forEach(b => { const r = b.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - line); if (d < gap) { gap = d; best = b.dataset.row!; } });
      if (!best || best === was) return;
      was = best; quiet.current = performance.now() + 14000; clearTimeout(timer); timer = window.setTimeout(() => latest.current(best, "scroll"), 110);
    };
    const scroll = () => { raf ||= requestAnimationFrame(near); };
    addEventListener("scroll", scroll, { passive: true });
    return () => { removeEventListener("scroll", scroll); cancelAnimationFrame(raf); clearTimeout(timer); };
  }, []);
  // The first match plays while you search.
  const first = query ? shown[0]?.id : undefined;
  useEffect(() => { if (!first) return; const t = window.setTimeout(() => latest.current(first), 260); return () => clearTimeout(t); }, [first]);
  // Hold Option and scroll over the screen: the row slides, as it does on a Mac.
  useEffect(() => {
    const el = root.current!; let last = 0;
    const wheel = (e: WheelEvent) => { if (!e.altKey) return; e.preventDefault(); if (performance.now() - last < 260) return; last = performance.now(); const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; latest.current(d < 0 ? "focus-left" : "focus-right"); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  // One marker slides from row to row.
  useLayoutEffect(() => {
    const box = list.current!, mark = pill.current!, put = () => {
      const b = box.querySelector<HTMLElement>(`[data-row="${now}"]`); mark.style.opacity = b ? "1" : "0"; if (!b) return;
      const a = b.getBoundingClientRect(), o = box.getBoundingClientRect(); mark.style.transform = `translateY(${a.top - o.top}px)`; mark.style.height = `${a.height}px`;
    };
    put(); const size = new ResizeObserver(put); size.observe(box); return () => size.disconnect();
  }, [now, query, style]);
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement && !e.ctrlKey && !e.altKey && !e.metaKey;
      if (typing) return;
      const k = side(e.code); setHeld(h => h.has(k) ? h : new Set(h).add(k));
      const mods = [e.ctrlKey && "ctrl", e.altKey && "alt", e.shiftKey && "shift", e.metaKey && "cmd"].filter(Boolean).join();
      const hit = mods && ACTIONS.find(a => { const c = a.chord(style); return c.mods.join() === mods && code(c.key) === e.code; });
      if (hit) { e.preventDefault(); latest.current(hit.id); }
    };
    // macOS sends no key-up for keys released while Command is down, so letting go of Command clears them all.
    const up = (e: KeyboardEvent) => setHeld(h => { if (e.code.startsWith("Meta")) return new Set(); const n = new Set(h); n.delete(side(e.code)); return n; });
    const clear = () => setHeld(new Set());
    addEventListener("keydown", press); addEventListener("keyup", up); addEventListener("blur", clear);
    return () => { removeEventListener("keydown", press); removeEventListener("keyup", up); removeEventListener("blur", clear); };
  }, [style]);

  /** Pointing at a row plays it, unless the pointer is only passing by. */
  const listen = (id: string) => ({
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType !== "mouse") return; clearTimeout(wait.current); quiet.current = performance.now() + 14000; wait.current = window.setTimeout(() => run(id), 140); },
    onPointerLeave: () => clearTimeout(wait.current), onFocus: (e: React.FocusEvent) => { if (e.target.matches(":focus-visible")) run(id); }, onClick: () => { clearTimeout(wait.current); run(id); },
  });
  const item = (on: boolean, codes: string[]) => `flex w-full items-center justify-between gap-4 rounded-full px-4 py-2 text-left text-[16px] transition-[color,opacity] duration-200 ${on ? "text-ink" : "text-body"} ${fits(codes) ? "" : "opacity-30"}`;
  const numbered = /^(jump|setup)-/;

  return (
    <div className="mt-9 gap-x-12 lg:mx-[calc((100%-min(1280px,100vw-56px))/2)] lg:grid lg:grid-cols-[minmax(340px,410px)_minmax(0,1fr)] xl:gap-x-16">
      <p role="status" className="sr-only">{said}</p>

      {/* The Mac stays while the list goes by, so you can always see what a shortcut does. On a phone only its screen stays. */}
      <div ref={mac} className="max-lg:contents lg:sticky lg:top-[88px] lg:col-start-2 lg:row-start-1 lg:self-start">
        <div ref={root} className="mx-auto max-w-[880px] max-lg:sticky max-lg:top-[84px] max-lg:z-10 max-lg:before:absolute max-lg:before:-inset-x-5 max-lg:before:-top-[90px] max-lg:before:bottom-6 max-lg:before:-z-10 max-lg:before:bg-page">
          <Screen line={line} title={hand?.title ?? row!.title} keys={hand ? hand.how : <Keys keys={row!.keys} />} go={c => run(`jump-${c + 1}`)} />
        </div>
        <div className="relative z-[5] mx-auto max-w-[880px]"><Keyboard lit={lit} down={push ? new Set([...lit, ...held]) : held} used={used} next={next} pick={pick} /></div>
      </div>

      <div className="min-w-0 max-lg:mx-auto max-lg:mt-9 max-lg:max-w-[560px] lg:col-start-1 lg:row-start-1">
        <div role="group" aria-label="Shortcut style" className="flex flex-wrap gap-1.5 max-lg:justify-center">
          {STYLES.map(s => <button key={s.id} type="button" aria-pressed={s.id === style} onClick={() => setStyle(s.id)} className="chip px-3!">{s.name}</button>)}
        </div>
        <p className="mt-3 text-[16px] max-lg:text-center lg:min-h-[3em]">{about.about}</p>
        <span className="relative mt-4 block">
          <Glyph plain name="search" weight={2.4} size={17} className="pointer-events-none absolute top-1/2 left-5 -translate-y-1/2 text-quiet" />
          <input id="find" type="search" value={text} onChange={e => setText(e.target.value)} aria-label="Search shortcuts" placeholder="Search, for example: stack" autoComplete="off" className="h-12 w-full rounded-full bg-white pr-5 pl-12 text-[16px] text-ink shadow-[0_0_0_1px_rgb(16_19_26/0.42)] placeholder:text-quiet" />
        </span>

        <div ref={list} className="relative isolate mt-8 lg:-mx-4">
          <span ref={pill} aria-hidden className="absolute inset-x-0 top-0 -z-10 rounded-full bg-white opacity-0 shadow-panel transition-[transform,opacity] duration-[380ms] ease-spring motion-reduce:transition-none" />
          {SECTIONS.map(section => {
            const list = shown.filter(r => r.section === section && !numbered.test(r.id)), nine = shown.filter(r => r.section === section && numbered.test(r.id));
            return list.length + nine.length > 0 && (
              <section key={section} className="mb-9">
                <h2 className="px-4 font-display text-[26px] tracking-[-0.02em] text-ink">{section}</h2>
                <ul className="mt-1.5">
                  {list.map(r => <li key={r.id}><button type="button" data-row={r.id} {...listen(r.id)} className={item(r.id === now, r.codes)}>{r.title}<Keys keys={r.keys} /></button></li>)}
                  {nine.length > 0 && <li className={`px-4 py-2 text-[16px] transition-opacity duration-200 ${fits(nine[0].codes) ? "" : "opacity-30"}`}><span className="flex items-center justify-between gap-4">{section === "Setups" ? "Open a saved setup" : "Focus a column by number"}<Keys keys={nine[0].keys.slice(0, -1)} /></span><span className="mt-2 flex flex-wrap justify-end gap-1.5">{nine.map(r => <button key={r.id} type="button" aria-label={`${r.title}: ${spoken(r.keys)}`} {...listen(r.id)} className={`cap size-8! ${r.id === now ? "bg-deep! text-white!" : ""}`}>{r.keys.at(-1)}</button>)}</span></li>}
                </ul>
              </section>
            );
          })}
          {!query && <section>
            <h2 className="px-4 font-display text-[26px] tracking-[-0.02em] text-ink">By hand</h2>
            <ul className="mt-1.5">{HAND.map(h => <li key={h.id}><button type="button" data-row={h.id} {...listen(h.id)} className={item(h.id === now, ["AltLeft"])}>{h.title}<span className="flex shrink-0 items-center gap-1.5 text-[15px] text-quiet">{h.how}</span></button></li>)}</ul>
            <p className="mt-2 px-4 text-[15px] text-quiet">Three- and four-finger swipes slide the row too. They are off by default, and nobody has tried them on real hardware yet.</p>
          </section>}
          {!shown.length && <p className="px-4 text-ink">Nothing matches. <button type="button" className="link" onClick={() => setText("")}>Show them all</button></p>}
        </div>
      </div>
    </div>
  );
}
