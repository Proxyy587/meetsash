"use client";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { ACTIONS, SECTIONS, STYLES, code, keysOf, spoken, type Mod, type StyleId } from "@/lib/shortcuts";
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

function Keyboard({ lit, held }: { lit: Set<string>; held: Set<string> }) {
  const look = (c: string) => `grid place-items-center transition-[background-color,color,transform,box-shadow] duration-200 ${held.has(c) ? "translate-y-px bg-ink text-white shadow-none" : lit.has(c) ? "bg-deep text-white shadow-[0_2px_0_#8f2111]" : "bg-panel text-quiet shadow-[0_0_0_1px_rgb(16_19_26/0.08),0_2px_0_rgb(16_19_26/0.1)]"}`;
  const round = "rounded-[min(6px,1.1cqw)]";
  return (
    <div aria-hidden className="@container rounded-bar bg-[#dfe4eb] p-[1.6%] select-none">
      <div className="grid gap-[1.1cqw] text-[clamp(9px,2.05cqw,15px)] leading-none font-medium">
        {ROWS.map((row, r) => (
          <div key={r} className="grid grid-cols-[repeat(58,1fr)] [--gap:1.1cqw]">
            {row.map(([c, label, w]) => c === "Arrows" ? (
              <span key={c} className="mx-[calc(var(--gap)/2)] grid gap-px" style={{ gridColumn: `span ${w}` }}>{(["ArrowUp", "ArrowDown"] as const).map(k => <span key={k} className={`${round} ${look(k)}`}>{k === "ArrowUp" ? "↑" : "↓"}</span>)}</span>
            ) : (
              <span key={c} className={`mx-[calc(var(--gap)/2)] h-[5.6cqw] ${round} ${look(c)} ${label.length > 1 ? "text-[0.72em] max-sm:text-transparent" : ""}`} style={{ gridColumn: `span ${w}` }}>{label}</span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ShortcutBoard() {
  const [style, setStyle] = useState<StyleId>("arrows"), [active, setActive] = useState("focus-right"), [text, setText] = useState(""), [held, setHeld] = useState<Set<string>>(new Set());
  const query = useDeferredValue(text.trim().toLowerCase());

  const rows = useMemo(() => ACTIONS.map(a => { const keys = keysOf(a.chord(style)); return { ...a, keys, find: `${a.title} ${a.section} ${a.id} ${spoken(keys)}`.toLowerCase() }; }), [style]);
  const shown = rows.filter(r => query.split(/\s+/).every(w => r.find.includes(w)));
  const now = rows.find(r => r.id === active)!, chord = now.chord(style), about = STYLES.find(s => s.id === style)!;
  const lit = useMemo(() => new Set([...chord.mods.map(m => MODS[m]), code(chord.key)]), [chord]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement && !e.ctrlKey && !e.altKey && !e.metaKey;
      if (typing) return;
      setHeld(h => h.has(e.code) ? h : new Set(h).add(e.code));
      const mods = [e.ctrlKey && "ctrl", e.altKey && "alt", e.shiftKey && "shift", e.metaKey && "cmd"].filter(Boolean).join();
      const hit = mods && ACTIONS.find(a => { const c = a.chord(style); return c.mods.join() === mods && code(c.key) === e.code; });
      if (hit) { e.preventDefault(); setActive(hit.id); }
    };
    // macOS sends no key-up for keys released while Command is down, so letting go of Command clears them all.
    const up = (e: KeyboardEvent) => setHeld(h => { if (e.code.startsWith("Meta")) return new Set(); const n = new Set(h); n.delete(e.code); return n; });
    const clear = () => setHeld(new Set());
    addEventListener("keydown", down); addEventListener("keyup", up); addEventListener("blur", clear);
    return () => { removeEventListener("keydown", down); removeEventListener("keyup", up); removeEventListener("blur", clear); };
  }, [style]);

  return (
    <div className="mt-10">
      <div role="group" aria-label="Shortcut style" className="flex flex-wrap gap-1.5">
        {STYLES.map(s => <button key={s.id} type="button" aria-pressed={s.id === style} onClick={() => setStyle(s.id)} className={`h-10 rounded-control px-4 text-[15px] font-medium transition-colors duration-200 max-sm:px-3 ${s.id === style ? "bg-ink text-white" : "bg-tint text-ink hover:bg-[#dde3ea]"}`}>{s.name}</button>)}
      </div>
      <p className="mt-3 text-[16px]">{about.about}</p>

      <div className="mt-8 grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="top-28 z-10 self-start max-lg:sticky max-lg:top-[68px] max-lg:-mx-5 max-lg:bg-page max-lg:px-5 max-lg:pt-3 max-lg:pb-3 lg:sticky lg:order-2">
          <Keyboard lit={lit} held={held} />
          <div className="mt-4 flex items-center justify-between gap-4 lg:mt-6">
            <p className="heading text-ink max-lg:text-[16px]" role="status">{now.title}</p>
            <Keys keys={now.keys} />
          </div>
          <p className="mt-1 text-[15px] text-quiet max-lg:hidden">Point at a shortcut, or press its keys, to light it up here. In the settings file it is called <code className="font-mono text-[13.5px] text-ink">{now.id}</code>.</p>
        </div>

        <div>
          <label htmlFor="find" className="block text-[15px] font-medium text-ink">Search shortcuts</label>
          <span className="relative mt-2 block">
            <MagnifyingGlassIcon aria-hidden weight="bold" size={17} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-quiet" />
            <input id="find" type="search" value={text} onChange={e => setText(e.target.value)} placeholder="Try stack, or Option S" autoComplete="off" className="h-12 w-full rounded-control bg-panel pr-4 pl-10 text-[16px] text-ink shadow-[0_0_0_1px_rgb(16_19_26/0.42)] placeholder:text-quiet" />
          </span>
          {SECTIONS.map(section => {
            const list = shown.filter(r => r.section === section);
            return list.length > 0 && (
              <section key={section} className="mt-9">
                <h2 className="heading">{section}</h2>
                <ul className="-mx-3 mt-2">
                  {list.map(r => (
                    <li key={r.id}><button type="button" onPointerEnter={e => e.pointerType === "mouse" && setActive(r.id)} onFocus={() => setActive(r.id)} onClick={() => setActive(r.id)} className={`flex w-full items-center justify-between gap-4 rounded-control px-3 py-2 text-left text-[16px] transition-colors duration-150 ${r.id === active ? "bg-tint text-ink" : "text-body"}`}>{r.title}<Keys keys={r.keys} /></button></li>
                  ))}
                </ul>
              </section>
            );
          })}
          {!shown.length && <p className="mt-9 text-ink">Nothing matches “{text}”. <button type="button" className="link" onClick={() => setText("")}>Clear the search</button></p>}
        </div>
      </div>
    </div>
  );
}
