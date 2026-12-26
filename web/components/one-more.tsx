"use client";
import { useEffect, useRef, useState } from "react";
import { calm } from "@/lib/pane";
import { asset } from "@/lib/site";

const NUMBER = ["", "one", "two", "three", "four", "five", "six"], LEAST = 2, MOST = 6;
const PAINT = ["#f2452d", "#4668b8", "#e3a23c", "#3e7a66", "#7b5bb5", "#d0605f"];
type Box = [x: number, y: number, w: number, h: number];

/** Where window i of n sits, in parts of the screen. */
const KINDS: { name: string; says: string; like: string; at: (i: number, n: number) => Box }[] = [
  { name: "Tiling", says: "Everyone gets a smaller share.", like: "AeroSpace, yabai, Amethyst", at: (i, n) => { const w = (98 - 2 * n) / n; return [2 + i * (w + 2), 4, w, 92]; } },
  { name: "Sash", says: "Same width. The row just slides.", like: "Free and open source", at: (i, n) => [2 + i * 48 - Math.max(0, n * 48 + 2 - 100), 4, 46, 92] },
  { name: "Snapping", says: "They pile up until you place them.", like: "Rectangle, Magnet, macOS tiling", at: i => [5 + i * 8.5, 6 + i * 7, 48, 56] },
];

/** The same windows in three kinds of window manager. Move the pointer across to open more of them. */
export function OneMore() {
  const row = useRef<HTMLDivElement>(null), [n, setN] = useState(3), hand = useRef(false);
  useEffect(() => {
    if (calm()) { setN(5); return; }
    let timer = 0;
    const seen = new IntersectionObserver(([e]) => { clearInterval(timer); if (e.isIntersecting) timer = window.setInterval(() => { if (!hand.current) setN(v => (v >= MOST ? LEAST : v + 1)); }, 1500); }, { threshold: 0.35 });
    seen.observe(row.current!);
    return () => { clearInterval(timer); seen.disconnect(); };
  }, []);
  const move = (e: React.PointerEvent) => { if (e.pointerType !== "mouse") return; hand.current = true; const b = row.current!.getBoundingClientRect(); setN(Math.min(MOST, LEAST + Math.floor(((e.clientX - b.left) / b.width) * (MOST - LEAST + 1)))); };

  return (
    <div onPointerMove={move} onPointerLeave={() => { hand.current = false; }}>
      <h2 className="title-section">Now open <em className="inline-grid justify-items-start [&>*]:col-start-1 [&>*]:row-start-1">{NUMBER.slice(LEAST).map((w, i) => <span key={w} aria-hidden={i + LEAST !== n} className={`transition-[opacity,transform] duration-300 ease-out ${i + LEAST === n ? "" : i + LEAST < n ? "-translate-y-3 opacity-0" : "translate-y-3 opacity-0"}`}>{w}</span>)}</em></h2>
      <div ref={row} className="mt-10 grid gap-x-6 gap-y-12 md:mt-14 md:grid-cols-[1fr_1.35fr_1fr] md:items-center">
        {KINDS.map(k => {
          const us = k.name === "Sash";
          return (
            <figure key={k.name} className={us ? "max-md:-order-1" : ""}>
              <div aria-hidden className={`relative aspect-[16/10] overflow-hidden rounded-[18px] bg-cover bg-center [contain:strict] ${us ? "shadow-[0_0_0_4px_var(--color-accent),0_30px_60px_-28px_rgb(24_34_56/.6)]" : "shadow-panel"}`} style={{ backgroundImage: `url(${asset("/scene/dusk.webp")})` }}>
                {PAINT.map((paint, i) => {
                  const on = i < n, [x, y, w, h] = k.at(i, Math.max(n, i + 1));
                  return (
                    <span key={paint} className={`absolute overflow-hidden rounded-[7px] bg-white shadow-[0_0_0_.5px_rgb(16_19_26/.4),0_8px_16px_-8px_rgb(8_12_30/.7)] transition-[left,top,width,height,opacity,scale] duration-[520ms] ease-out ${on ? "" : "scale-90 opacity-0"}`} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, zIndex: i }}>
                      <span className="flex h-[13%] min-h-[9px] items-center gap-[3px] pl-[5px]" style={{ background: paint }}>{[0, 1, 2].map(d => <i key={d} className="size-[4px] shrink-0 rounded-full bg-white/85" />)}</span>
                      <span className="block space-y-[5px] p-[7px]">{[62, 100, 92, 78, 96, 54].map((l, j) => <i key={j} className="block h-[3px] rounded-full bg-ink/14" style={{ width: `${l}%`, ...(j ? {} : { height: 5, background: paint, opacity: 0.75 }) }} />)}</span>
                    </span>
                  );
                })}
              </div>
              <figcaption className="mt-5">
                <b className="block font-display text-[27px] leading-tight font-normal tracking-[-0.02em] text-ink">{k.name}</b>
                <span className="mt-1 block text-[17px] text-ink">{k.says}</span>
                <span className="block text-[15px] text-quiet">{k.like}</span>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
}
