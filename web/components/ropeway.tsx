"use client";
import { useEffect, useRef } from "react";
import { preload } from "react-dom";
import { type Kind, ropeway } from "@/lib/ropeway";
import { asset } from "@/lib/site";
import { Glyph } from "./glyph";

const SCENES = {
  day: { sky: "linear-gradient(#2140a0, #325bc2 34%, #6496e4 62%, #bcd6f3 84%)", hang: 0.585, low: 0, back: "bottom-[-15%] max-md:right-[-30%]", mid: "h-[max(34vw,56svh)] w-[calc(100%+max(107.4vw,176.8svh))]", start: ["d", "c", "e", "b", "a", "f"] as Kind[] },
  dusk: { sky: "linear-gradient(#0f1130, #2a2461 26%, #6d4486 50%, #c9688a 68%, #ff9d72 86%)", hang: 0.6, /* On a phone the footer is tall, so the line keeps its distance from the bottom. */ low: 235, /* Low enough to leave the sky behind the links dark. */ back: "bottom-[-42%] max-md:right-[-30%] max-md:bottom-[-250px]", /* Just high enough to cover the feet of the big word. */ mid: "h-[max(31vw,59svh)] w-[calc(100%+max(98vw,186.4svh))] max-md:h-[min(46svh,358px)] max-md:w-[calc(100%+min(145.3svh,1131px))]", start: ["a", "e", "c", "b", "f", "d"] as Kind[] },
};

/** Painted clouds with a cable car line across them. Nothing here has a button: the line, the cable and the cabins are the controls. */
export function Ropeway({ scene, alone = false, fade = "", children }: { scene: keyof typeof SCENES; alone?: boolean; /** Classes for the colour the clouds dissolve into. */ fade?: string; /** Stands among the clouds, behind the line. */ children?: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null), row = useRef<HTMLDivElement>(null), cable = useRef<SVGSVGElement>(null), mid = useRef<HTMLDivElement>(null), front = useRef<HTMLDivElement>(null), a = useRef<HTMLImageElement>(null), b = useRef<HTMLImageElement>(null), hook = useRef<HTMLSpanElement>(null);
  const s = SCENES[scene], art = (n: string) => asset(`/scene/${scene}-${n}.webp`), lazy = scene === "dusk" ? "lazy" : "eager";

  if (scene === "day") for (const k of s.start.slice(0, 4)) preload(art(k), { as: "image" }); // The cabins are there from the first frame.

  useEffect(() => {
    const line = ropeway({ root: root.current!, row: row.current!, cable: cable.current!, layers: [{ el: mid.current!, pace: 0.06, drift: 5 }, { el: front.current!, pace: 0.2, drift: 12 }], pylons: [a.current!, b.current!], hook: hook.current! }, { scene, start: s.start, hang: s.hang, low: s.low, pylons: [0.13, 0.87], alone });
    // The scene comes up out of the clouds once its pictures are here and someone is looking. A slow connection waits 3 seconds at most.
    let gone = false;
    const el = root.current!, ready = () => Promise.race([Promise.allSettled([art("back"), art("mid"), art("front"), asset("/scene/pylon.webp"), ...s.start.slice(0, 4).map(art)].map(src => { const i = new Image(); i.src = src; return i.decode(); })), new Promise(r => setTimeout(r, 3000))]);
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      ready().then(() => requestAnimationFrame(() => requestAnimationFrame(() => { if (!gone) { el.dataset.in = ""; line.enter(); } })));
    }, { threshold: scene === "day" ? 0 : 0.3 });
    seen.observe(el);
    return () => { gone = true; seen.disconnect(); delete el.dataset.in; line.stop(); };
  }, [scene, s, alone]);

  return (
    <div className="absolute inset-0 -z-10">
      <div ref={root} tabIndex={0} role="application" aria-label="A cable car line above the clouds. Each cabin is a window with its own width. The arrow keys slide the line, Enter hangs another cabin, Delete takes one away, and the others never shrink." className="group/line absolute inset-0 cursor-grab touch-pan-y overflow-hidden outline-none select-none focus-visible:outline-3 focus-visible:-outline-offset-8 focus-visible:outline-white data-held:cursor-grabbing data-held:[&_*]:cursor-grabbing! data-hook:cursor-pointer" style={{ background: s.sky }}>
        <img src={art("back")} alt="" loading={lazy} fetchPriority={scene === "day" ? "high" : "auto"} draggable={false} className={`rise pointer-events-none absolute right-[-7%] w-[max(104%,165svh)] max-w-none max-md:w-[max(104%,116svh)] ${s.back}`} />
        {children}
        <div ref={mid} aria-hidden className={`rise pointer-events-none absolute bottom-[-6%] left-0 bg-[length:auto_100%] bg-repeat-x ${s.mid}`} style={{ "--wait": "0.12s", backgroundImage: `url(${art("mid")})` } as React.CSSProperties} />
        {[a, b].map((r, i) => <img key={i} ref={r} style={{ visibility: "hidden", "--from": "var(--drop, 0px)", "--time": "1.1s", "--fade": "0s", "--wait": `${0.38 + i * 0.1}s` } as React.CSSProperties} src={asset("/scene/pylon.webp")} alt="" loading={lazy} draggable={false} className={`rise pointer-events-none absolute top-0 left-0 max-w-none ${scene === "dusk" ? "brightness-[.62] saturate-[1.2]" : ""}`} />)}
        <svg ref={cable} aria-hidden className="strung pointer-events-none absolute inset-0 size-full" fill="none"><path stroke="#2a2140" strokeWidth="4.6" /><path stroke="#8a92c0" strokeWidth="1.4" transform="translate(0 -.8)" /></svg>
        <div ref={row} />
        <div ref={front} aria-hidden className="rise pointer-events-none absolute bottom-[-13%] left-0 h-[max(23vw,38svh)] w-[calc(100%+max(106.1vw,175.4svh))] bg-[length:auto_100%] bg-repeat-x" style={{ "--wait": "0.2s", backgroundImage: `url(${art("front")})` } as React.CSSProperties} />
        <span ref={hook} aria-hidden className="pointer-events-none absolute top-0 left-0">
          <span className="absolute grid size-11 -translate-1/2 scale-50 place-items-center rounded-full bg-white text-ink opacity-0 shadow-[0_0_0_2.6px_#2a2140,0_10px_22px_-6px_rgb(30_30_80/.6)] transition-[opacity,scale] duration-300 ease-spring group-active/line:scale-85! group-data-hook/line:scale-100 group-data-hook/line:opacity-100"><Glyph name="plus" size={20} weight={2.6} /></span>
        </span>
      </div>
      {fade && <span aria-hidden className={`pointer-events-none absolute inset-x-0 -bottom-px bg-linear-to-b from-transparent ${fade}`} />}
    </div>
  );
}
