"use client";
import { useEffect, useRef, useState } from "react";
import { calm } from "@/lib/pane";
import { Body, CABINS, Clouds, Hanger, Wire } from "./cabin";

const NUMBER = ["", "one", "two", "three", "four", "five", "six"], LEAST = 2, MOST = 6;
/** Where the cabins come to rest in the heap: left and width in percent, height above the ground in points, and tilt. */
const HEAP = [[3, 8, -4], [49, 4, 5], [25, 76, -8], [52, 96, 10], [5, 136, 7], [32, 176, -5]];
const FALL = "transition-[left,width,translate,rotate,opacity] duration-[620ms] ease-spring";

const KINDS = [
  { name: "Tiling", says: "Everyone gets a smaller share.", like: "AeroSpace, yabai, Amethyst" },
  { name: "Sash", says: "Same room for all. The row just slides.", like: "Free, for everyone" },
  { name: "Snapping", says: "They pile up until you place them.", like: "Rectangle, Magnet, macOS tiling" },
] as const;

/** The same cabins on three lines, one for each kind of window manager. Move the pointer across to open more of them, or click for one more. */
export function OneMore() {
  const row = useRef<HTMLDivElement>(null), [n, setN] = useState(3), hand = useRef(false);
  const more = () => setN(v => (v >= MOST ? LEAST : v + 1));
  useEffect(() => {
    if (calm()) { setN(5); return; }
    let timer = 0;
    const seen = new IntersectionObserver(([e]) => { clearInterval(timer); if (e.isIntersecting) timer = window.setInterval(() => { if (!hand.current) more(); }, 1900); }, { threshold: 0.35 });
    seen.observe(row.current!);
    return () => { clearInterval(timer); seen.disconnect(); };
  }, []);
  const move = (e: React.PointerEvent) => { if (e.pointerType !== "mouse") return; hand.current = true; const b = row.current!.getBoundingClientRect(); setN(Math.min(MOST, Math.max(LEAST, LEAST + Math.floor(((e.clientX - b.left) / b.width) * (MOST - LEAST + 1))))); };

  return (
    <div onPointerLeave={() => { hand.current = false; }}>
      <h2 className="title-section">Now open <em className="inline-grid justify-items-start [&>*]:col-start-1 [&>*]:row-start-1">{NUMBER.slice(LEAST).map((w, i) => <span key={w} aria-hidden={i + LEAST !== n} className={`transition-[opacity,transform] duration-300 ease-out ${i + LEAST === n ? "" : i + LEAST < n ? "-translate-y-3 opacity-0" : "translate-y-3 opacity-0"}`}>{w}</span>)}</em></h2>
      <div ref={row} onPointerMove={move} onClick={e => { if ((e.nativeEvent as PointerEvent).pointerType !== "mouse") more(); }} className="mx-auto mt-10 grid w-[min(1240px,100%-24px)] gap-x-5 gap-y-10 md:mt-12 md:grid-cols-[1fr_1.62fr_1fr]">
        {KINDS.map(({ name, says, like }) => {
          const us = name === "Sash";
          return (
            <figure key={name} className={us ? "max-md:-order-1" : ""}>
              <div aria-hidden className={`relative isolate h-[clamp(300px,29vw,380px)] overflow-hidden rounded-[24px] bg-linear-to-b from-[#1b1a48] via-[#6d4486] via-55% to-[#ff9d72] [contain:strict] ${us ? "shadow-[0_0_0_4px_var(--color-accent),0_30px_60px_-28px_rgb(24_34_56/.6)]" : ""}`}>
                <Clouds art="mid" className={`bottom-[-26%] h-[78%] ${us ? "" : "bg-[position:-600px_0]"}`} />
                <Wire className="top-[52px]" />
                {name === "Snapping" ? CABINS.map((c, i) => {
                  const on = i < n, [x, up, tilt] = HEAP[i];
                  return <span key={i} className={`absolute bottom-3 ${FALL} ${on ? "" : "opacity-0"}`} style={{ left: `${x}%`, width: "45%", zIndex: i, translate: `0 ${on ? -up : -400}px`, rotate: `${on ? tilt : tilt * -2}deg` }}><Body {...c} tall={102} /></span>;
                }) : (
                  <div className={`absolute inset-0 transition-transform duration-[720ms] ease-out`} style={us ? { transform: `translateX(${-Math.max(0, n * 36 + 2 - 100)}%)` } : undefined}>
                    {CABINS.map((c, i) => {
                      const on = i < n, w = us ? 34 : (98 - 2 * Math.max(n, i + 1)) / Math.max(n, i + 1), x = 2 + i * (w + 2);
                      return <span key={i} className={`absolute top-[52px] ${FALL} ${on ? "" : "opacity-0"}`} style={{ left: `${x}%`, width: `${w}%`, translate: on ? "0 0" : "0 260px" }}><Hanger /><Body {...c} tall={us ? 138 : 128} squeeze={!us} /></span>;
                    })}
                  </div>
                )}
                <Clouds art="front" className="z-10 bottom-[-17%] h-[34%]" />
              </div>
              <figcaption className="mt-5">
                <b className="block font-display text-[29px] leading-tight font-normal tracking-[-0.02em] text-ink">{name}</b>
                <span className="mt-1 block text-[17px] text-ink">{says}</span>
                <span className="block text-[15px] text-quiet">{like}</span>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
}
