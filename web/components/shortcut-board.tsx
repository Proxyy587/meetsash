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

function Keyboard({ lit, held, only, pick }: { lit: Set<string>; held: Set<string>; only: string; pick: (code: string) => void }) {
  const look = (c: string) => `grid cursor-pointer place-items-center transition-[background-color,color,transform,box-shadow] duration-150 hover:translate-y-px active:translate-y-0.5 ${only === c ? "bg-ink text-white shadow-none" : held.has(c) ? "translate-y-px bg-ink text-white shadow-none" : lit.has(c) ? "bg-deep text-white shadow-[0_2px_0_#8f2111]" : "bg-panel text-quiet shadow-[0_0_0_1px_rgb(16_19_26/0.08),0_2px_0_rgb(16_19_26/0.1)]"}`;
  const round = "rounded-[min(6px,1.1cqw)]";
  return (
    <div aria-hidden className="@container rounded-control bg-[#dfe4eb] p-[1.6%] select-none">
      <div className="grid gap-[1.1cqw] text-[clamp(9px,2.05cqw,15px)] leading-none font-medium">
        {ROWS.map((row, r) => (
          <div key={r} className="grid grid-cols-[repeat(58,1fr)] [--gap:1.1cqw]">
            {row.map(([c, label, w]) => c === "Arrows" ? (
              <span key={c} className="mx-[calc(var(--gap)/2)] grid gap-px" style={{ gridColumn: `span ${w}` }}>{(["ArrowUp", "ArrowDown"] as const).map(k => <span key={k} onClick={() => pick(k)} className={`${round} ${look(k)}`}>{k === "ArrowUp" ? "↑" : "↓"}</span>)}</span>
            ) : (
              <span key={c} onClick={() => pick(c)} className={`mx-[calc(var(--gap)/2)] h-[5.6cqw] ${round} ${look(c)} ${label.length > 1 ? "text-[0.72em] max-sm:text-transparent" : ""}`} style={{ gridColumn: `span ${w}` }}>{label}</span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ShortcutBoard() {
  const [style, setStyle] = useState<StyleId>("arrows"), [active, setActive] = useState("focus-right"), [text, setText] = useState(""), [only, setOnly] = useState(""), [held, setHeld] = useState<Set<string>>(new Set());
  const query = useDeferredValue(text.trim().toLowerCase());

  const rows = useMemo(() => ACTIONS.map(a => { const keys = keysOf(a.chord(style)); const c = a.chord(style); return { ...a, keys, codes: [...c.mods.map(m => MODS[m]), code(c.key)], find: `${a.title} ${a.section} ${a.id} ${spoken(keys)}`.toLowerCase() }; }), [style]);
  const shown = rows.filter(r => (!only || r.codes.includes(only)) && query.split(/\s+/).every(w => r.find.includes(w)));
  const pick = (c: string) => { const same = c.replace("Right", "Left").replace("ArrowLeft", c), k = Object.values(MODS).includes(same) ? same : c; const uses = rows.find(r => r.codes.includes(k)); setOnly(only === k || !uses ? "" : k); if (uses) setActive(uses.id); };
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
    <div className="mt-9">
      <div role="group" aria-label="Shortcut style" className="flex flex-wrap justify-center gap-1.5">
        {STYLES.map(s => <button key={s.id} type="button" aria-pressed={s.id === style} onClick={() => { setStyle(s.id); setOnly(""); }} className="chip max-sm:px-3">{s.name}</button>)}
      </div>
      <p className="mt-3 text-center text-[16px]">{about.about}</p>

      <div className="sticky top-[74px] z-10 -mx-5 mt-5 bg-page px-5 pt-4 pb-3 [mask-image:linear-gradient(#000_calc(100%-10px),transparent)]">
        <div className="mx-auto max-w-[640px]">
          <Keyboard lit={lit} held={held} only={only} pick={pick} />
          <div className="mt-3 flex items-center justify-between gap-4 pb-2">
            <p className="heading text-ink max-lg:text-[16px]" role="status">{now.title}</p>
            <Keys keys={now.keys} />
          </div>
        </div>
      </div>

      <div className="mx-auto mt-4 max-w-[640px]">
        <label htmlFor="find" className="block text-center text-[15px]">Point at a shortcut, press its keys, or choose a key above to see what uses it.</label>
        <span className="relative mt-4 block">
          <MagnifyingGlassIcon aria-hidden weight="bold" size={17} className="pointer-events-none absolute top-1/2 left-5 -translate-y-1/2 text-quiet" />
          <input id="find" type="search" value={text} onChange={e => setText(e.target.value)} aria-label="Search shortcuts" placeholder="Search, for example: stack" autoComplete="off" className="h-12 w-full rounded-full bg-white pr-5 pl-12 text-[16px] text-ink shadow-[0_0_0_1px_rgb(16_19_26/0.42)] placeholder:text-quiet" />
        </span>
      </div>
      <div className="mx-auto mt-10 max-w-[980px] gap-x-16 md:columns-2">
        {SECTIONS.map(section => {
          const list = shown.filter(r => r.section === section);
          return list.length > 0 && (
            <section key={section} className="mb-10 break-inside-avoid">
              <h2 className="font-display text-[26px] tracking-[-0.02em] text-ink">{section}</h2>
              <ul className="-mx-3 mt-2">
                {list.map(r => (
                  <li key={r.id} className="break-inside-avoid"><button type="button" onPointerEnter={e => e.pointerType === "mouse" && setActive(r.id)} onFocus={() => setActive(r.id)} onClick={() => setActive(r.id)} className={`flex w-full items-center justify-between gap-4 rounded-full px-3 py-2 text-left text-[16px] transition-colors duration-150 ${r.id === active ? "bg-tint text-ink" : "text-body"}`}>{r.title}<Keys keys={r.keys} /></button></li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {!shown.length && <p className="text-center text-ink">Nothing matches. <button type="button" className="link" onClick={() => { setText(""); setOnly(""); }}>Show them all</button></p>}
    </div>
  );
}
