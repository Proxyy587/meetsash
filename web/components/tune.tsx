"use client";
import { AppWindowIcon, CheckIcon, CopyIcon, GearSixIcon, KeyboardIcon, MoonIcon, PowerIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { ACTIONS, STYLES, cap, code, keysOf, type StyleId } from "@/lib/shortcuts";
import { CELLS, Strip, type Frame, type Rect, type Shape } from "@/lib/strip";
import { APPS, Scene, calm, type Shots } from "@/lib/try-strip-scene";
import { asset } from "@/lib/site";
import { Keys } from "./keys";
import { Icon, Ring, Window } from "./try-strip-window";
import css from "./try-strip-window.module.css";

const W = 1180, H = 752, APPLY = 420;
/** The values a fresh sash.toml starts with. */
const START = { gap_inner: 8, gap_outer: 8, animation_ms: 260, border_width: 3, border_color: "#F2452D", dim_others: 0, style: "arrows" as StyleId };
type Settings = typeof START;
const SECTION: Record<keyof Settings, string> = { gap_inner: "layout", gap_outer: "layout", animation_ms: "look", border_width: "look", border_color: "look", dim_others: "look", style: "shortcuts" };
const COLOURS = [["#F2452D", "Vermilion"], ["#FFB52E", "Marigold"], ["#4C7DFF", "Blue"], ["#2FA36B", "Green"], ["#F5F7FA", "White"]];
const WIDTHS: [number, string][] = [[1 / 3, "One third of the screen."], [0.5, "Half the screen."], [2 / 3, "Two thirds of the screen."], [1, "The full width."]];
const SUMMARY: Record<Shape, string> = {
  2: "Two windows side by side.", 3: "Three windows in a row.", "2+1": "Two stacked on the left, one tall on the right.", "1+2": "One tall on the left, two stacked on the right.",
  4: "Four windows, two by two.", 5: "Five windows, three over two.", 6: "Six windows, two rows of three.",
};
const SHAPES = Object.keys(SUMMARY).sort((a, b) => ["2", "3", "2+1", "1+2", "4", "5", "6"].indexOf(a) - ["2", "3", "2+1", "1+2", "4", "5", "6"].indexOf(b)) as Shape[];
const FIRST = [0.5, 1 / 3, 2 / 3, 1 / 3];
/** Where the windows sit when Sash is off. */
const LOOSE: Rect[] = [{ x: 60, y: 40, w: 560, h: 520 }, { x: 420, y: 110, w: 380, h: 460 }, { x: 610, y: 60, w: 500, h: 430 }, { x: 250, y: 250, w: 420, h: 340 }];
const chord = (id: string, style: StyleId) => keysOf(ACTIONS.find(a => a.id === id)!.chord(style));
const caps = (keys: string[]) => keys.map(cap).join("");

const lines = (s: Settings) => {
  const changed = (Object.keys(START) as (keyof Settings)[]).filter(k => s[k] !== START[k]), out: { text: string; key?: string }[] = [];
  for (const section of ["layout", "look", "shortcuts"]) {
    const keys = changed.filter(k => SECTION[k] === section);
    if (!keys.length) continue;
    out.push({ text: `[${section}]` }, ...keys.map(k => ({ text: `${k} = ${typeof s[k] === "string" ? `"${s[k]}"` : s[k]}`, key: k })));
  }
  return out;
};

interface Board { on: number | undefined; ratio: number; grid: Shape | null; order: number[]; next: Record<string, number[]>; floating: boolean; running: boolean }

/** The board from the menu bar, a few settings, and a small desktop that follows both. */
export function Tune({ shots }: { shots: Shots }) {
  const root = useRef<HTMLDivElement>(null), scene = useRef<Scene>(null), strip = useRef<Strip>(null), float = useRef<number | null>(null), running = useRef(true), panel = useRef<HTMLDivElement>(null), styles = useRef<HTMLDivElement>(null);
  const [set, setSet] = useState<Settings>(START), [hint, setHint] = useState(""), [copied, setCopied] = useState(false), [board, setBoard] = useState<Board | null>(null), live = useRef(set), peeking = useRef(false);

  const model = () => {
    if (!strip.current) { const s = strip.current = new Strip(W, H); APPS.forEach((_, i) => { s.focus = Math.max(0, i - 1); s.insert(i, { r: FIRST[i] }); }); s.focus = 0; s.scroll = 0; s.reveal(); }
    return strip.current;
  };
  const read = () => {
    const s = model(), next: Board["next"] = {};
    for (const g of SHAPES) { const c = s.copy(); c.leave(); c.lay(g); next[g] = c.shown; }
    setBoard({ on: float.current ?? s.current, ratio: s.column ? s.ratio(s.column) : 0, grid: s.grid, order: s.order, next, floating: float.current !== null, running: running.current });
  };
  /** Moves the little desktop to a strip, either the real one or one that is only being looked at. */
  const show = (s = model(), ms = live.current.animation_ms) => {
    const sc = scene.current;
    if (!sc) return;
    let frames: Map<number, Frame>;
    if (!running.current) frames = new Map(LOOSE.map((r, i) => [i, { ...r, scrolls: false, hidden: false }]));
    else { frames = s.frames(); if (float.current !== null) frames.set(float.current, { x: W * 0.2, y: H * 0.15, w: W * 0.6, h: H * 0.7, scrolls: false, hidden: false }); }
    const on = running.current ? float.current ?? s.current : undefined;
    sc.ms = ms; sc.border = live.current.border_width;
    sc.sync(frames, { on, scroll: s.scroll });
    for (const [id, w] of sc.wins) w.el.style.zIndex = !running.current ? String(id + 1) : id === float.current ? "5" : id === on ? "3" : "2";
  };
  const act = (what: (s: Strip) => void) => { if (!running.current) return; peeking.current = false; what(model()); show(); read(); };
  const peek = (what: (s: Strip) => void) => { if (!running.current || matchMedia("(hover: none)").matches) return; const c = model().copy(); what(c); peeking.current = true; show(c, Math.min(live.current.animation_ms, APPLY)); };
  const back = () => { if (peeking.current) { peeking.current = false; show(); } };
  const change = (more: Partial<Settings>) => {
    const s = { ...live.current, ...more }, m = model(), moved = "gap_inner" in more;
    live.current = s; setSet(s); setCopied(false);
    m.inner = s.gap_inner; m.outer = s.gap_outer;
    if (moved) { m.reveal(); if (scene.current) { scene.current.scale(scene.current.k, m.tall); } show(m, 0); }
    else if ("animation_ms" in more) return;
    else { if (scene.current) scene.current.border = s.border_width; scene.current?.wake(); }
  };
  const power = (on: boolean) => { running.current = on; peeking.current = false; const f = float.current; float.current = null; if (f !== null) model().insert(f, { r: FIRST[f] }); setHint(""); show(); read(); };
  const hover = () => {
    const s = model(), id = s.current;
    if (!running.current) return;
    if (float.current !== null) { const f = float.current; float.current = null; s.insert(f, { r: FIRST[f] }); }
    else if (id !== undefined) { float.current = id; s.remove(id); }
    show(); read();
  };

  useEffect(() => {
    const el = root.current!, sc = scene.current = new Scene(el, shots), off = new AbortController(), o = { signal: off.signal };
    let told = 0;
    const fit = new ResizeObserver(() => { const k = el.clientWidth / W; if (!k) return; sc.scale(k, model().tall); show(model(), 0); });
    fit.observe(el); read();
    el.addEventListener("pointerdown", e => {
      if (e.button) return;
      const b = el.getBoundingClientRect(), hit = sc.hit((e.clientX - b.left) / sc.k, (e.clientY - b.top) / sc.k), x = e.clientX, y = e.clientY;
      el.addEventListener("pointerup", u => { if (Math.hypot(u.clientX - x, u.clientY - y) < 8 && hit && hit.id !== float.current) act(s => s.pick(hit.id)); }, { once: true, ...o });
    }, o);
    el.addEventListener("keydown", e => {
      const bare = !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey, hit = ACTIONS.find(a => {
        const c = a.chord(live.current.style);
        return code(c.key) === e.code && ((bare && /^focus-(left|right|up|down)$/.test(a.id) && e.code.startsWith("Arrow")) || (e.ctrlKey === c.mods.includes("ctrl") && e.altKey === c.mods.includes("alt") && e.shiftKey === c.mods.includes("shift") && e.metaKey === c.mods.includes("cmd")));
      });
      if (!hit || hit.id === "raise-floating" || hit.id === "next-display") return;
      e.preventDefault();
      if (hit.id === "float") hover(); else act(s => s.run(hit.id));
      setHint(hit.title); clearTimeout(told); told = window.setTimeout(() => setHint(""), 1800);
    }, o);
    return () => { off.abort(); fit.disconnect(); sc.stop(); clearTimeout(told); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shots]);

  // With the slide time changing, the row runs back and forth so the difference can be seen.
  const pace = useRef(0);
  const speed = (ms: number) => { change({ animation_ms: ms }); clearTimeout(pace.current); if (!calm()) pace.current = window.setTimeout(() => act(s => { if (s.focus >= s.cols.length - 1) s.go(0); else s.go(s.cols.length - 1); }), 140); };
  useEffect(() => () => clearTimeout(pace.current), []);

  const toml = lines(set), text = toml.map(l => l.text).join("\n");
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${text}\n`); } catch { const t = Object.assign(document.createElement("textarea"), { value: `${text}\n` }); document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 1800);
  };
  const b = board, tell = (label: string, what?: (s: Strip) => void) => ({ onPointerEnter: () => { setHint(label); if (what) peek(what); }, onPointerLeave: () => { setHint(""); back(); }, onFocus: () => setHint(label), onBlur: () => { setHint(""); back(); } });
  const off = !b?.running, n = b?.order.length ?? 4, status = off ? "Sash is off. Your windows are where you left them." : `${n} window${n === 1 ? "" : "s"} on this strip.`;
  const tile = (on: boolean) => `block w-full rounded-[10px] p-[5px] text-center transition-[background-color,box-shadow] duration-150 disabled:cursor-default ${on ? "bg-accent/14 shadow-[inset_0_0_0_1.5px_var(--color-accent)]" : "bg-ink/[0.035] shadow-[inset_0_0_0_1px_rgb(16_19_26/0.07)] hover:bg-ink/8 hover:shadow-[inset_0_0_0_1px_rgb(16_19_26/0.18)]"}`;
  const rail = "grid size-[34px] place-items-center rounded-[10px] bg-ink/5 text-ink transition-colors hover:bg-ink/12 sm:size-[30px] sm:rounded-[9px]";
  const wide = (label: string, value: string, input: React.ReactNode) => <label className="grid grid-cols-[1fr_auto] items-center gap-x-4"><span className="text-[15px] text-ink">{label}</span><span className="text-[14px] text-quiet tabular-nums">{value}</span><span className="col-span-2 -mt-1.5 -mb-1 flex">{input}</span></label>;
  const range = (label: string, at: number, min: number, max: number, step: number, on: (v: number) => void, says: string) => <input type="range" aria-label={label} aria-valuetext={says} min={min} max={max} step={step} value={at} onChange={e => on(+e.target.value)} style={{ "--at": (at - min) / (max - min) } as React.CSSProperties} className={`${css.range} w-full`} />;

  return (
    <section id="tune" className="section">
      <div className="shell text-center">
        <h2 className="title-section">Make it <em>yours</em>.</h2>
        <p className="lead mx-auto mt-4 max-w-[48ch]">Choose on the board and the desktop follows. Each setting is one line in a text file.</p>
      </div>
      <div className="shell mt-10 grid items-start gap-5 md:mt-12 lg:min-h-[830px] lg:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]">
        <div className="contents lg:grid lg:gap-5">
          <div className="max-lg:sticky max-lg:top-[84px] max-lg:z-10">
            <div ref={root} role="application" tabIndex={0} aria-label="A small desktop with four windows. It follows the board and the settings, and the shortcuts work here." className="relative aspect-[1180/752] w-full touch-manipulation overflow-clip rounded-[18px] bg-[#2a2f63] bg-cover bg-center shadow-panel select-none lg:rounded-panel" style={{ backgroundImage: `url(${asset("/scene/dusk.webp")})`, "--ring": set.border_color } as React.CSSProperties}>
              <Ring />
              {APPS.map((a, i) => <Window key={a.key} id={i} app={i} shots={shots} />)}
              {/* The app darkens everything behind the window in focus, wallpaper included. */}
              <span className="pointer-events-none absolute inset-0 z-[2] bg-black transition-opacity duration-200" style={{ opacity: board?.running && board.on !== undefined ? set.dim_others : 0 }} />
            </div>
          </div>

          <div role="group" aria-label="The Sash board" className="rounded-[18px] bg-[#f4f6fa] p-3.5 shadow-panel sm:p-4">
            <div className="grid gap-4 sm:grid-cols-[minmax(0,130fr)_1px_minmax(0,376fr)_1px_30px]">
              <div className="grid content-start gap-2 max-sm:grid-cols-4">
                <h3 className="text-[12px] font-semibold text-quiet max-sm:col-span-4">Width</h3>
                {WIDTHS.map(([r, label]) => {
                  const on = !off && !b?.grid && Math.abs((b?.ratio ?? 0) - r) < 0.02 && !b?.floating;
                  return (
                    <button key={r} type="button" disabled={off} aria-label={label} aria-pressed={on} {...tell(label, s => s.setWidth({ r }))} onClick={() => act(s => s.setWidth({ r }))} className={`${tile(on)} h-[47px]`}>
                      <span className="flex h-full gap-[3px]">
                        <span className={`grid place-items-center rounded-[5px] transition-colors ${on ? "bg-accent" : "bg-[#c6c8d2]"}`} style={{ width: `${r * 100}%` }}>{b?.on !== undefined && <Icon app={b.on} size={18} />}</span>
                        {r < 1 && <span className="flex-1 rounded-[5px] bg-ink/8" />}
                      </span>
                    </button>
                  );
                })}
              </div>
              <span className="bg-ink/10 max-sm:hidden" />
              <div className="min-w-0">
                <h3 className="text-[12px] font-semibold text-quiet">Layouts</h3>
                <div className="mt-2 flex gap-1.5">
                  {(b?.order ?? [0, 1, 2, 3]).map(i => { const on = i === b?.on && !off; return <button key={i} type="button" disabled={off} aria-label={APPS[i].title} aria-pressed={on} {...tell(APPS[i].title)} onClick={() => act(s => s.pick(i))} className={`grid size-8 place-items-center rounded-[9px] transition-colors ${on ? "bg-ink/12 shadow-[inset_0_0_0_2px_var(--color-accent)]" : "bg-ink/5 hover:bg-ink/10"}`}><Icon app={i} size={18} /></button>; })}
                </div>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {SHAPES.map(g => {
                    const on = !off && b?.grid === g, ids = b?.next[g] ?? [];
                    return (
                      <button key={g} type="button" disabled={off} aria-label={`${SUMMARY[g]} ${caps(chord(`layout-${g}`, set.style))}`} aria-pressed={on} {...tell(SUMMARY[g], s => { s.leave(); s.lay(g); })} onClick={() => act(s => { s.leave(); s.lay(g); })} className={`${tile(on)} h-[86px]`}>
                        <span className="relative block h-[59px]">
                          {CELLS[g].map((c, i) => <span key={i} className={`absolute grid place-items-center rounded-[4px] ${on ? "bg-accent/18" : "bg-ink/9"}`} style={{ left: `calc(${c.x * 100}% + ${c.x * 3}px)`, top: `calc(${c.y * 100}% + ${c.y * 3}px)`, width: `calc(${c.w * 100}% - ${(1 - c.w) * 3}px)`, height: `calc(${c.h * 100}% - ${(1 - c.h) * 3}px)` }}>{ids[i] !== undefined && <Icon app={ids[i]} size={CELLS[g].length > 3 ? 13 : 16} />}</span>)}
                        </span>
                        <span className="mt-[3px] block text-[11px] leading-[14px] text-quiet">{caps(chord(`layout-${g}`, set.style))}</span>
                      </button>
                    );
                  })}
                  <button type="button" disabled={off} aria-label="The strip, with the widths you chose." aria-pressed={!off && !b?.grid} {...tell("The strip, with the widths you chose.", s => s.leave())} onClick={() => act(s => s.leave())} className={`${tile(!off && !b?.grid)} h-[86px]`}>
                    <span className="flex h-[59px] gap-[3px]">{[0, 1, 2, 3].map(i => <span key={i} className={`grid flex-1 place-items-center rounded-[4px] ${!off && !b?.grid ? "bg-accent/18" : "bg-ink/9"}`}>{b?.order[i] !== undefined && <Icon app={b.order[i]} size={11} />}</span>)}</span>
                    <span className="mt-[3px] block text-[11px] leading-[14px] text-quiet">{caps(chord("layout-strip", set.style))}</span>
                  </button>
                </div>
              </div>
              <span className="bg-ink/10 max-sm:hidden" />
              <div className="flex items-center gap-2 max-sm:justify-between sm:flex-col">
                <button type="button" aria-label="Settings" {...tell("Settings")} onClick={() => panel.current?.querySelector("input")?.focus()} className={rail}><GearSixIcon size={16} /></button>
                <button type="button" aria-label="Shortcuts" {...tell("Shortcuts")} onClick={() => styles.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()} className={rail}><KeyboardIcon size={16} /></button>
                <button type="button" aria-label="Quit Sash and put windows back" {...tell("Quit Sash and put windows back")} onClick={() => power(false)} className={rail}><PowerIcon size={16} /></button>
                <span className="flex-1 max-sm:hidden" />
                <button type="button" disabled={off} aria-pressed={!!b?.floating} aria-label={b?.floating ? "Return this window to the strip" : "Float this window"} {...tell(b?.floating ? "Return this window to the strip" : "Float this window")} onClick={hover} className={rail}><AppWindowIcon size={16} weight={b?.floating ? "fill" : "regular"} /></button>
                <button type="button" aria-pressed={set.dim_others > 0} aria-label="Dim other windows" {...tell(set.dim_others > 0 ? "Stop dimming other windows" : "Dim other windows")} onClick={() => change({ dim_others: set.dim_others > 0 ? 0 : 0.3 })} className={rail}><MoonIcon size={16} weight={set.dim_others > 0 ? "fill" : "regular"} /></button>
                <button type="button" role="switch" aria-checked={!off} aria-label="Sash" {...tell(off ? "Turn Sash on" : "Turn Sash off and put windows back")} onClick={() => power(off)} className={`relative h-[18px] w-8 shrink-0 rounded-full transition-colors duration-200 ${off ? "bg-ink/22" : "bg-accent"}`}><span className={`absolute top-[2px] left-[2px] h-[14px] w-[18px] rounded-full bg-white shadow transition-transform duration-300 ease-spring ${off ? "" : "translate-x-[10px]"}`} /></button>
              </div>
            </div>
            <p className="mt-3.5 border-t border-ink/10 pt-3 text-[13px] leading-tight text-quiet">{hint || status}</p>
          </div>
        </div>

        <div className="grid gap-5">
          <div ref={panel} role="group" aria-label="Settings" className="grid gap-2 rounded-[18px] bg-white p-5 shadow-panel sm:px-6">
            {wide("Gap", `${set.gap_inner} pt`, range("Gap between windows and around the edge", set.gap_inner, 0, 64, 1, v => change({ gap_inner: v, gap_outer: v }), `${set.gap_inner} points`))}
            {wide("Border thickness", `${set.border_width} pt`, range("Border thickness", set.border_width, 1, 12, 1, v => change({ border_width: v }), `${set.border_width} points`))}
            {wide("Slide time", set.animation_ms ? `${set.animation_ms} ms` : "Off", range("Slide time", set.animation_ms, 0, 1000, 20, speed, set.animation_ms ? `${set.animation_ms} milliseconds` : "Off"))}
            {wide("Dim the others", set.dim_others ? `${Math.round(set.dim_others * 100)}%` : "Off", range("Dim the others", set.dim_others, 0, 0.8, 0.05, v => change({ dim_others: Math.round(v * 100) / 100 }), set.dim_others ? `${Math.round(set.dim_others * 100)} percent` : "Off"))}
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[15px] whitespace-nowrap text-ink">Border colour</span>
              <Choice label="Border colour" options={COLOURS.map(c => c[0])} at={set.border_color} pick={v => change({ border_color: v })} className="flex gap-2 sm:gap-2.5">
                {(v, on) => <span title={COLOURS.find(c => c[0] === v)![1]} className={`block size-7 rounded-full transition-transform duration-300 ease-spring ${on ? "scale-100 shadow-[inset_0_0_0_1px_rgb(16_19_26/0.15),0_0_0_2.5px_#fff,0_0_0_4.5px_var(--color-ink)]" : "scale-90 shadow-[inset_0_0_0_1px_rgb(16_19_26/0.15)] hover:scale-100"}`} style={{ background: v }} />}
              </Choice>
            </div>
            <div ref={styles} className="mt-2 border-t border-ink/10 pt-3.5">
              <span className="text-[15px] text-ink">Shortcut style</span>
              <Choice label="Shortcut style" options={STYLES.map(s => s.id)} at={set.style} pick={v => change({ style: v as StyleId })} className="mt-2.5 grid grid-cols-2 gap-1.5">
                {(v, on) => <span className={`grid h-9 place-items-center rounded-full text-[14px] font-medium transition-colors ${on ? "bg-ink text-white" : "bg-ink/5 text-ink hover:bg-ink/10"}`}>{STYLES.find(s => s.id === v)!.name}</span>}
              </Choice>
              <p className="mt-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[14px]">
                <span className="inline-flex items-center gap-2">Next column <Keys keys={chord("focus-right", set.style)} /></span>
                <span className="inline-flex items-center gap-2">Next width <Keys keys={chord("cycle-width", set.style)} /></span>
              </p>
            </div>
          </div>

          <div className="rounded-[18px] bg-ink p-5 text-white">
            <div className="flex min-h-9 items-center justify-between gap-3">
              <span className="font-mono text-[13px] text-white/70">sash.toml</span>
              <span className="flex gap-1.5">
                {toml.length > 0 && <button type="button" onClick={() => { change(START); panel.current?.querySelector("input")?.focus({ preventScroll: true }); }} className="h-9 rounded-full px-3 text-[13.5px] font-medium text-white/75 transition-colors hover:text-white focus-visible:outline-white">Reset</button>}
                <button type="button" onClick={copy} disabled={!toml.length} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[13.5px] font-medium text-ink transition-[scale,opacity] duration-300 ease-spring focus-visible:outline-white active:scale-95 disabled:cursor-default disabled:opacity-35">{copied ? <CheckIcon weight="bold" /> : <CopyIcon weight="bold" />}{copied ? "Copied" : "Copy"}</button>
              </span>
            </div>
            <pre className="mt-2.5 min-h-[78px] overflow-x-auto font-mono text-[13px] leading-[19.5px] text-white/90"><code>{toml.length ? toml.map((l, i) => <span key={l.key ?? `${l.text}${i}`} className={`block ${l.text.startsWith("[") ? "text-white/70" : ""}`}>{l.text}</span>) : <span className="whitespace-pre-wrap text-white/70">{"# Change something above.\n# The lines for your file appear here."}</span>}</code></pre>
            <p role="status" className="sr-only">{copied ? "Copied" : ""}</p>
          </div>
        </div>
      </div>
      <p className="shell mt-6 text-center text-[14px] text-quiet pointer-coarse:hidden">Pointing at a tile previews it here. In the app, windows move when you click.</p>
    </section>
  );
}

/** One of several, with the arrow keys. */
function Choice({ label, options, at, pick, className, children }: { label: string; options: string[]; at: string; pick: (v: string) => void; className: string; children: (v: string, on: boolean) => React.ReactNode }) {
  const step = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const i = (options.indexOf(at) + d + options.length) % options.length;
    pick(options[i]); (e.currentTarget.children[i] as HTMLElement).focus();
  };
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={step} className={className}>
      {options.map(v => <button key={v} type="button" role="radio" aria-checked={v === at} aria-label={COLOURS.find(c => c[0] === v)?.[1]} tabIndex={v === at ? 0 : -1} onClick={() => pick(v)} className="rounded-full">{children(v, v === at)}</button>)}
    </div>
  );
}
