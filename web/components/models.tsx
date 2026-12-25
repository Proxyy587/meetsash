"use client";
import { ArrowCounterClockwiseIcon, PlusIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Media } from "@/lib/media";
import { Stage, calm, type Rect } from "@/lib/pane";
import { PaneView } from "./pane";

type Model = "snapping" | "tiling" | "scrolling";
const START = 2, G = 8;
// The order windows open in, and where each new one goes in the row.
const ROWS = { 2: [0, 1], 3: [0, 2, 1], 4: [0, 2, 3, 1] } as Record<number, number[]>;

/** Where each window goes on a screen of W by H once `n` are open. */
function places(model: Model, n: number, W: number, H: number): (Rect | null)[] {
  const h = H - 2 * G, half = (W - 3 * G) / 2, out: (Rect | null)[] = [null, null, null, null];
  if (model === "snapping") {
    out[0] = { x: G, y: G, w: half, h }; out[1] = { x: 2 * G + half, y: G, w: half, h };
    if (n > 2) out[2] = { x: W * 0.2, y: H * 0.16, w: W * 0.56, h: H * 0.66 };
    if (n > 3) out[3] = { x: W * 0.36, y: H * 0.27, w: W * 0.56, h: H * 0.66 };
  } else if (model === "tiling") {
    const w = (W - G) / n - G;
    ROWS[n].forEach((id, i) => { out[id] = { x: G + i * (w + G), y: G, w, h }; });
  } else {
    const slid = n === 4 ? 1 : 0;
    ROWS[n].forEach((id, i) => { out[id] = { x: G + (i - slid) * (half + G), y: G, w: half, h }; });
  }
  return out;
}

function Screen({ model, shots, names, open, wallpaper }: { model: Model; shots: Media[]; names: string[]; open: number; wallpaper: string }) {
  const root = useRef<HTMLDivElement>(null), stage = useRef<Stage>(null), was = useRef(open);

  const draw = useCallback((n: number, ms: number) => {
    const el = root.current!, s = stage.current!, W = el.clientWidth, H = el.clientHeight, to = places(model, n, W, H);
    s.tall = H - 2 * G;
    s.panes.forEach((p, i) => {
      const r = to[i], shown = p.el.dataset.open === "";
      if (r && !shown) { // A window opens in its own place, then the rest react.
        s.place(i, r); p.el.dataset.open = "";
        if (ms) p.el.animate([{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], { duration: 380, delay: model === "snapping" ? 0 : 160, fill: "backwards", easing: "cubic-bezier(.22,1,.36,1)" });
        p.el.style.opacity = "1";
      } else if (!r && shown) { delete p.el.dataset.open; p.el.style.opacity = "0"; }
      p.el.style.zIndex = model === "snapping" ? String(i) : "";
    });
    s.move(to, ms);
  }, [model]);

  useEffect(() => {
    const el = root.current!, s = stage.current = new Stage([...el.querySelectorAll<HTMLElement>(".pane")], shots);
    const fit = new ResizeObserver(() => draw(was.current, 0));
    fit.observe(el);
    return () => { fit.disconnect(); s.stop(); };
  }, [shots, draw]);
  useEffect(() => { if (was.current !== open) { was.current = open; draw(open, calm() ? 0 : 560); } }, [open, draw]);

  return (
    <div ref={root} aria-hidden className={`relative aspect-[16/10] w-full ${model === "scrolling" ? "[--corner:9px] [--drop:0_8px_18px_-10px_rgb(18_26_46/0.5)]" : "[--corner:5px]"}`}>
      <span className="absolute inset-0 rounded-control bg-[#2a2f63] bg-cover bg-center" style={{ backgroundImage: `url(${wallpaper})` }} />
      <div className={model === "scrolling" ? "" : "absolute inset-0 overflow-hidden rounded-control"}>
        {shots.map((shot, i) => <PaneView key={i} shot={shot} name={names[i]} onScreen={i < START} />)}
      </div>
      {model === "scrolling" && <>
        <span className="absolute inset-y-0 right-full w-screen bg-page/55" /><span className="absolute inset-y-0 left-full w-screen bg-page/55" />
      </>}
      <span className="absolute inset-0 rounded-control shadow-[0_0_0_1px_rgb(16_19_26/0.3)]" />
    </div>
  );
}

export function Models({ shots, small, names, wallpaper, like }: { shots: Media[]; small: Media[]; names: string[]; wallpaper: string; like: { snapping: string; tiling: string } }) {
  const [open, setOpen] = useState(START), root = useRef<HTMLDivElement>(null), touched = useRef(false);

  // Plays once when you reach it. After that the button is yours.
  useEffect(() => {
    if (calm()) return;
    const timers: number[] = [];
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      timers.push(...[700, 2300].map((t, i) => window.setTimeout(() => { if (!touched.current) setOpen(START + 1 + i); }, t)));
    }, { threshold: 0.5 });
    seen.observe(root.current!);
    return () => { seen.disconnect(); timers.forEach(clearTimeout); };
  }, []);

  const full = open === 4, screen = { names, open, wallpaper };
  return (
    <div ref={root} className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-[minmax(0,3fr)_minmax(0,9fr)] md:gap-x-20 md:gap-y-8 lg:gap-x-24">
      <div className="col-span-2 md:col-span-1 md:col-start-2 md:row-span-2 md:row-start-1">
        {/* The row fades out on the left and runs off the page on the right. */}
        <div className="-mr-[60vw] -mb-8 pr-[60vw] pb-8 max-md:-ml-5 max-md:pl-5 md:-ml-16 md:pl-16 md:[mask-image:linear-gradient(90deg,transparent,#000_64px)]">
          <div className="w-[82%] md:w-[80%]"><Screen model="scrolling" shots={shots} {...screen} /></div>
        </div>
        <div className="mt-6 flex flex-wrap items-start justify-between gap-x-8 gap-y-5 md:w-[80%]">
          <div>
            <h3 className="text-[clamp(24px,2.4vw,32px)] leading-tight font-semibold tracking-[-0.035em]">Sash scrolls. Nothing shrinks.</h3>
            <p className="mt-2 max-w-[40ch]">The new window joins the row beside the one you are using, and the row runs past the screen.</p>
          </div>
          <button type="button" onClick={() => { touched.current = true; setOpen(full ? START : open + 1); }} className="inline-flex h-12 items-center gap-2 rounded-control bg-ink px-5 font-medium whitespace-nowrap text-white transition-[background-color,transform] duration-200 hover:bg-[#262b36] active:scale-[0.98]">
            {full ? <ArrowCounterClockwiseIcon weight="bold" aria-hidden /> : <PlusIcon weight="bold" aria-hidden />}{full ? "Start again" : "Open a window"}
          </button>
        </div>
        <p className="sr-only" role="status">{touched.current ? `${open} windows open.` : ""}</p>
      </div>
      {([["snapping", "Snapping covers", "The new window lands on top of the others."], ["tiling", "Tiling squeezes", "Every window gets narrower to make room."]] as const).map(([model, name, what]) => (
        <div key={model} className="md:col-start-1">
          <Screen model={model} shots={small} {...screen} />
          <h3 className="mt-3.5 text-[17px] leading-tight font-semibold tracking-[-0.015em]">{name}</h3>
          <p className="mt-1 text-[15px] leading-snug">{what} <span className="text-quiet">{like[model]}</span></p>
        </div>
      ))}
    </div>
  );
}
