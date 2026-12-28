"use client";
import { useEffect, useRef, useState } from "react";
import { before, facts, now, typing } from "@/content/speed";
import { calm } from "@/lib/pane";
import { asset } from "@/lib/site";
import { Body, Clouds, Hanger, Wire } from "./cabin";
import { Glyph } from "./glyph";
import { Keys } from "./keys";

type Letter = { c: string; lost: boolean };
type Page = [Letter[], Letter[]];
const SIDES = [{ name: `Sash ${before}`, ms: typing.before }, { name: `Sash ${now}`, ms: typing.now }];
const WINDOWS = [{ name: "Notes", paint: "#3f6f6b", low: "#22405a" }, { name: "Mail", paint: "#4558ab", low: "#2a2c62" }];
/** Quick typing: the first letter comes 60 ms after the shortcut, then one every 100 ms. */
const WORD = "hello", FIRST = 60, EVERY = 100, ROUND = 5200;
const set = (s: string, lost = false): Letter[] => [...s].map(c => ({ c, lost }));
const landed = (ms: number): Page => { const n = [...WORD].filter((_, i) => FIRST + i * EVERY < ms).length; return [set(WORD.slice(0, n), true), set(WORD.slice(n))]; };
const blank = (): Page[] => SIDES.map(() => [[], []]);
const tally = (p: Page) => ({ lost: [...p[0], ...p[1]].filter(l => l.lost).length, all: p[0].length + p[1].length });

/**
 * The same shortcut and the same typing in both versions. Letters go to the window that has the keyboard at that moment,
 * so in the old version the first ones end up in the window you just left. Visitors can press the arrow key and type too.
 */
export function Speed() {
  const box = useRef<HTMLDivElement>(null), hint = useRef<HTMLSpanElement>(null), play = useRef(() => {});
  const [at, setAt] = useState(1), [pages, setPages] = useState(() => SIDES.map(s => landed(s.ms))), [holds, setHolds] = useState([1, 1]);
  const [said, setSaid] = useState(() => SIDES.map(s => tally(landed(s.ms))));

  useEffect(() => {
    let active = 1, seen = false, mine = false, text = SIDES.map(s => landed(s.ms)), rounds: number[] = [], arrivals: number[] = [], rest = 0, since = 0;
    const keyboard = [1, 1], later = (f: () => void, ms: number) => rounds.push(window.setTimeout(f, ms));
    const show = () => { setPages(text); const t = text.map(tally); if (t[0].all) setSaid(t); };
    const clear = () => { text = blank(); setPages(text); };
    const go = (t = performance.now()) => {
      active = 1 - active; since = t; setAt(active);
      arrivals.forEach(clearTimeout);
      arrivals = SIDES.map((s, i) => window.setTimeout(() => { keyboard[i] = active; setHolds([...keyboard]); }, s.ms));
    };
    // Goes by when the key was pressed, because timers run late on a busy computer.
    const type = (c: string, t = performance.now()) => {
      SIDES.forEach((s, i) => { if (t - since >= s.ms) keyboard[i] = active; });
      text = text.map((p, i) => p.map((l, w) => (w === keyboard[i] ? [...l, { c, lost: w !== active }].slice(-8) : l)) as Page); show();
    };
    const cap = (down: boolean) => hint.current?.querySelector("[data-key]")?.toggleAttribute("data-down", down);
    const stop = () => { rounds.forEach(clearTimeout); rounds = []; cap(false); };

    const demo = () => {
      stop(); mine = false; clearTimeout(rest);
      if (calm()) return;
      clear(); if (active) go();
      later(() => { cap(true); go(); }, 900);
      later(() => cap(false), 1060);
      // Letters are due from the moment of the shortcut, whatever the timers do.
      [...WORD].forEach((c, i) => later(() => type(c), 900 + FIRST + i * EVERY));
      later(demo, ROUND);
    };
    play.current = demo;

    const press = (e: KeyboardEvent) => {
      if (!seen || e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).closest?.("input, textarea, select, dialog, [contenteditable]")) return;
      const arrow = e.key === "ArrowRight" || e.key === "ArrowLeft";
      if (!arrow && e.key !== "Backspace" && !/^\S$/.test(e.key)) return;
      if (!mine) { stop(); mine = true; clear(); }
      if (arrow) { if (!e.repeat) go(e.timeStamp); } else if (e.key === "Backspace") { text = text.map((p, i) => p.map((l, w) => (w === keyboard[i] ? l.slice(0, -1) : l)) as Page); show(); } else type(e.key, e.timeStamp);
      clearTimeout(rest); rest = window.setTimeout(() => { if (seen) demo(); }, 9000);
    };
    addEventListener("keydown", press);
    const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting === seen) return; seen = e.isIntersecting; if (seen) demo(); else { stop(); clearTimeout(rest); } }, { threshold: 0.4 });
    eye.observe(box.current!);
    return () => { removeEventListener("keydown", press); eye.disconnect(); stop(); arrivals.forEach(clearTimeout); clearTimeout(rest); };
  }, []);

  return (
    <div className="mx-auto w-[min(1240px,100%-24px)]">
      <div ref={box} onClick={() => play.current()} className="relative isolate grid cursor-pointer overflow-hidden rounded-[28px] bg-linear-to-b from-[#2343a6] via-[#4675d6] via-50% to-[#9dc0f0] text-white select-none md:grid-cols-2">
        <Clouds scene="day" art="mid" className="-z-10 bottom-[-150px] h-[330px] max-md:hidden" />
        <img src={asset("/scene/pylon.webp")} alt="" loading="lazy" draggable={false} className="pointer-events-none absolute top-[164px] left-1/2 -z-10 w-[132px] max-w-none -translate-x-1/2 max-md:hidden" />
        {SIDES.map(({ name, ms }, i) => {
          const { lost, all } = said[i];
          return (
            <div key={name} className="relative h-[408px] overflow-hidden md:h-[540px]">
              <Clouds scene="day" art="mid" className={`-z-10 bottom-[-90px] h-[200px] md:hidden ${i ? "bg-[position:-240px_0]" : ""}`} />
              <p className="pt-6 font-display text-[50px] leading-none tracking-[-0.035em] md:pt-9 md:text-[76px]">{ms} ms</p>
              <p className="mt-1.5 text-[16px] md:mt-2 md:text-[18px]">{name}</p>
              <Wire className="top-[122px] md:top-[172px]" />
              <div aria-hidden className="absolute inset-x-[4%] top-[122px] grid grid-cols-2 gap-x-[4%] transition-transform duration-[280ms] ease-out md:inset-x-[11%] md:top-[172px]" style={{ transform: `translateX(${at ? -2.5 : 2.5}%)` }}>
                {WINDOWS.map((w, n) => (
                  <span key={w.name} className="relative block">
                    <Hanger />
                    <span className="relative block h-[158px] md:h-[206px]">
                      <span className={`absolute -inset-[7px] rounded-[21px_21px_30px_30px] border-4 border-accent transition-opacity duration-100 ${n === at ? "" : "opacity-0"}`} />
                      <Body day paint={w.paint} low={w.low} name={w.name} />
                      <span className="absolute inset-x-[13px] top-[36px] bottom-[28px] overflow-hidden rounded-[6px] bg-[#fffdf6] p-2.5 text-left text-[25px] leading-none font-medium tracking-[-0.01em] text-[#2a2140] md:p-4 md:text-[34px]">
                        {pages[i][n].map((l, k) => <span key={k} className={l.lost ? "text-[#d8341c]" : ""}>{l.c}</span>)}
                        {holds[i] === n && <i className="absolute ml-0.5 h-[1.05em] w-[2.5px] translate-y-[-0.02em] rounded-full bg-[#2a2140]" />}
                        <i className="absolute inset-x-2.5 bottom-3 h-[3px] w-[62%] rounded-full bg-[#2a2140]/10 md:inset-x-4 md:bottom-4" /><i className="absolute inset-x-2.5 bottom-[25px] h-[3px] w-[80%] rounded-full bg-[#2a2140]/10 md:inset-x-4 md:bottom-[31px]" />
                      </span>
                    </span>
                  </span>
                ))}
              </div>
              <p className="absolute inset-x-0 bottom-4 mx-auto flex w-fit items-center gap-2 rounded-full border-[2.6px] border-[#2a2140] bg-white px-4 py-2 text-[15px] font-semibold whitespace-nowrap text-[#2a2140] tabular-nums md:bottom-8 md:px-5 md:text-[17px]">
                {lost ? <><i aria-hidden className="size-2.5 rounded-full bg-[#d8341c]" />{lost} of {all} letters in the wrong window</> : <><Glyph name="check" size={16} weight={3.2} />Every letter where you meant it</>}
              </p>
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-[18px] text-ink pointer-coarse:hidden">Your turn: press <span ref={hint}><Keys keys={["right"]} className="mx-1 !align-[1px]" /></span> and type straight away.</p>
      <p className="mt-6 hidden text-[18px] text-ink pointer-coarse:block">Tap to see it again.</p>
      <p className="mx-auto mt-2 max-w-[62ch] text-[15px] text-balance text-quiet">A replay in real time, with the waits we measured and a letter every tenth of a second. Usual result in apps that answer quickly, on one M4 Mac. Busy apps take longer.</p>
      <dl className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 border-t border-line pt-10 md:grid-cols-4">
        {facts.map(([n, what]) => <div key={what} className="flex flex-col-reverse"><dt className="mt-1.5 text-[16px]">{what}</dt><dd className="font-display text-[clamp(34px,3.6vw,44px)] leading-none tracking-[-0.025em] text-ink">{n}</dd></div>)}
      </dl>
    </div>
  );
}
