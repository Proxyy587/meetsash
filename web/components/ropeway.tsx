"use client";
import { MinusIcon, PlusIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { FEWEST, type Kind, MOST, ropeway } from "@/lib/ropeway";
import { asset } from "@/lib/site";

const SCENES = {
  day: { sky: "linear-gradient(#2140a0, #325bc2 34%, #6496e4 62%, #bcd6f3 84%)", hang: 0.575, start: ["d", "c", "e", "f", "b", "a", "c", "e"] as Kind[] },
  dusk: { sky: "linear-gradient(#0f1130, #2a2461 26%, #6d4486 50%, #c9688a 68%, #ff9d72 86%)", hang: 0.5, start: ["a", "e", "c", "b", "f", "d"] as Kind[] },
};

/** Painted clouds with a cable car line across them. Drag it, throw it, or open another cabin: the rest keep their width. */
export function Ropeway({ scene, controls = false, fade = "" }: { scene: keyof typeof SCENES; controls?: boolean; /** Classes for the colour the clouds dissolve into. */ fade?: string }) {
  const root = useRef<HTMLDivElement>(null), row = useRef<HTMLDivElement>(null), cable = useRef<SVGSVGElement>(null), mid = useRef<HTMLDivElement>(null), front = useRef<HTMLDivElement>(null), a = useRef<HTMLImageElement>(null), b = useRef<HTMLImageElement>(null), map = useRef<HTMLDivElement>(null);
  const line = useRef<ReturnType<typeof ropeway> | null>(null), [count, setCount] = useState(8);
  const s = SCENES[scene], art = (n: string) => asset(`/scene/${scene}-${n}.webp`), lazy = scene === "dusk" ? "lazy" : "eager";

  useEffect(() => {
    line.current = ropeway({ root: root.current!, row: row.current!, cable: cable.current!, layers: [{ el: mid.current!, pace: 0.06, drift: 5 }, { el: front.current!, pace: 0.2, drift: 12 }], pylons: [a.current!, b.current!], map: map.current, count: setCount }, { scene, start: s.start, hang: s.hang, pylons: [0.13, 0.87] });
    return () => line.current?.stop();
  }, [scene, s]);
  const keys = (e: React.KeyboardEvent) => { const by = { ArrowRight: 900, ArrowLeft: -900 }[e.key]; if (by) { e.preventDefault(); line.current?.push(by); } };

  return (
    <div className="absolute inset-0 -z-10">
      <div ref={root} role="img" aria-label="A cable car line above the clouds. The cabins have different widths, and none of them shrink when another joins." className="absolute inset-0 cursor-grab touch-pan-y overflow-hidden select-none data-held:cursor-grabbing data-held:*:cursor-grabbing" style={{ background: s.sky }}>
        <img src={art("back")} alt="" loading={lazy} fetchPriority={scene === "day" ? "high" : "auto"} draggable={false} className="pointer-events-none absolute right-[-7%] bottom-[-15%] w-[max(104%,165svh)] max-w-none max-md:right-[-30%] max-md:w-[max(104%,130svh)]" />
        <div ref={mid} aria-hidden className="pointer-events-none absolute bottom-[-6%] left-0 h-[max(34vw,56svh)] w-[calc(100%+max(107.4vw,176.8svh))] bg-[length:auto_100%] bg-repeat-x" style={{ backgroundImage: `url(${art("mid")})` }} />
        {[a, b].map((r, i) => <img key={i} ref={r} src={asset("/scene/pylon.webp")} alt="" loading={lazy} draggable={false} className={`pointer-events-none absolute top-0 left-0 max-w-none ${scene === "dusk" ? "brightness-[.62] saturate-[1.2]" : ""}`} />)}
        <svg ref={cable} aria-hidden className="pointer-events-none absolute inset-0 size-full" fill="none"><path stroke="#2a2140" strokeWidth="4.6" /><path stroke="#8a92c0" strokeWidth="1.4" transform="translate(0 -.8)" /></svg>
        <div ref={row} />
        <div ref={front} aria-hidden className="pointer-events-none absolute bottom-[-13%] left-0 h-[max(23vw,38svh)] w-[calc(100%+max(106.1vw,175.4svh))] bg-[length:auto_100%] bg-repeat-x" style={{ backgroundImage: `url(${art("front")})` }} />
      </div>
      {fade && <span aria-hidden className={`pointer-events-none absolute inset-x-0 -bottom-px bg-linear-to-b from-transparent ${fade}`} />}
      {controls && (
        <div className="absolute inset-x-0 bottom-[clamp(18px,3.4svh,34px)] flex justify-center">
          <div role="group" aria-label="Open and close cabins. The arrow keys slide the line." onKeyDown={keys} className="flex items-center gap-1.5 rounded-full bg-white p-1.5 shadow-[0_10px_34px_-10px_rgb(30_44_96/.5)]">
            <button type="button" onClick={() => line.current?.close()} disabled={count <= FEWEST} aria-label="Close a window" className="grid size-10 place-items-center rounded-full text-ink transition-[background-color,scale] duration-200 hover:bg-tint active:scale-90 disabled:opacity-30"><MinusIcon size={16} weight="bold" /></button>
            <div ref={map} aria-hidden className="relative h-5 w-[min(210px,34vw)] overflow-hidden">
              <span data-view="" className="absolute inset-y-0 left-1/2 -translate-x-1/2 rounded-[5px] shadow-[inset_0_0_0_2px_var(--color-accent)]" />
            </div>
            <span role="status" className="min-w-[88px] text-center text-[14.5px] font-medium text-ink tabular-nums">{count} windows</span>
            <button type="button" onClick={() => line.current?.open()} disabled={count >= MOST} className="flex h-10 items-center gap-1.5 rounded-full bg-ink pr-4 pl-3 text-[14.5px] font-medium text-white transition-[background-color,scale] duration-200 hover:bg-[#2a303c] active:scale-95 disabled:opacity-40"><PlusIcon size={15} weight="bold" />Open</button>
          </div>
        </div>
      )}
    </div>
  );
}
