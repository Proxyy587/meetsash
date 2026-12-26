"use client";
import { ArrowLeftIcon, ArrowRightIcon, PauseIcon, PlayIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Clip } from "@/lib/media";
import { calm } from "@/lib/pane";
import { Keys } from "./keys";

export interface Film { id: string; name: string; text: string; keys: string[][]; clip: Clip }

/** Real recordings, laid out the way Sash lays out windows: one row, full width each, and it slides. */
export function FilmStrip({ films }: { films: Film[] }) {
  const row = useRef<HTMLDivElement>(null), view = useRef<HTMLSpanElement>(null), cols = useRef<(HTMLElement | null)[]>([]), videos = useRef<(HTMLVideoElement | null)[]>([]);
  const [at, setAt] = useState(0), [stopped, setStopped] = useState(false), [seen, setSeen] = useState(false), now = useRef(0);

  const go = useCallback((i: number) => {
    const el = row.current!, c = cols.current[Math.max(0, Math.min(films.length - 1, i))]!;
    el.scrollTo({ left: c.offsetLeft - (el.clientWidth - c.offsetWidth) / 2, behavior: calm() ? "instant" : "smooth" });
  }, [films.length]);

  useEffect(() => {
    const el = row.current!; let raf = 0;
    const read = () => {
      raf = 0;
      const mid = el.scrollLeft + el.clientWidth / 2; let best = 0, far = Infinity;
      cols.current.forEach((c, i) => { const d = Math.abs(c!.offsetLeft + c!.offsetWidth / 2 - mid); if (d < far) { far = d; best = i; } });
      const from = cols.current[0]!.offsetLeft, last = cols.current.at(-1)!, all = last.offsetLeft + last.offsetWidth - from;
      view.current!.style.left = `${((el.scrollLeft - from) / all) * 100}%`; view.current!.style.width = `${(el.clientWidth / all) * 100}%`;
      if (now.current !== best) { now.current = best; setAt(best); }
    };
    const soon = () => { raf ||= requestAnimationFrame(read); };
    read(); el.addEventListener("scroll", soon, { passive: true });
    const fit = new ResizeObserver(read); fit.observe(el);
    const near = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.3 }); near.observe(el);
    if (calm()) setStopped(true);
    return () => { cancelAnimationFrame(raf); el.removeEventListener("scroll", soon); fit.disconnect(); near.disconnect(); };
  }, []);

  useEffect(() => { videos.current.forEach((v, i) => { if (!v) return; if (i === at && seen && !stopped) { v.preload = "auto"; v.play().catch(() => {}); } else v.pause(); }); }, [at, seen, stopped]);

  const keys = (e: React.KeyboardEvent) => { const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (by && !e.metaKey) { e.preventDefault(); go(at + by); } };
  const round = "grid size-10 place-items-center rounded-full text-ink transition-[background-color,scale] duration-200 hover:bg-tint active:scale-90 disabled:opacity-30";
  return (
    <div role="group" aria-label="Four recordings on a strip. The arrow keys slide it." onKeyDown={keys}>
      <div ref={row} tabIndex={0} className="relative flex snap-x snap-mandatory [scrollbar-width:none] gap-3 overflow-x-auto px-[calc((100%-min(1060px,84vw))/2)] py-2 outline-none [&::-webkit-scrollbar]:hidden focus-visible:*:data-on:outline-2">
        {films.map((f, i) => (
          <article key={f.id} ref={el => { cols.current[i] = el; }} data-on={i === at ? "" : undefined} onClick={() => i !== at && go(i)} className={`relative w-[min(1060px,84vw)] shrink-0 snap-center ${i === at ? "" : "cursor-pointer"}`}>
            <div className={`relative overflow-hidden rounded-panel bg-[#2a2461] transition-[box-shadow] duration-300 max-sm:rounded-control ${i === at ? "shadow-[0_0_0_4px_var(--color-accent),0_30px_60px_-30px_rgb(24_34_56/.5)]" : "shadow-panel"}`} style={{ aspectRatio: `${f.clip.width} / ${f.clip.height}` }}>
              {f.clip.video
                ? <video ref={el => { videos.current[i] = el; }} src={f.clip.video} poster={f.clip.poster ?? undefined} muted loop playsInline preload="none" aria-label={f.text} className="block size-full object-cover" />
                : f.clip.poster && <img src={f.clip.poster} alt={f.text} className="block size-full object-cover" />}
              <span className={`pointer-events-none absolute inset-0 bg-[#f5f7fa] transition-opacity duration-500 ${i === at ? "opacity-0" : "opacity-45"}`} />
              {i === at && f.clip.video && <button type="button" onClick={() => setStopped(!stopped)} aria-label={stopped ? "Play" : "Pause"} className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-night/80 text-white transition-transform duration-200 hover:scale-105 active:scale-95">{stopped ? <PlayIcon size={16} weight="fill" /> : <PauseIcon size={16} weight="fill" />}</button>}
            </div>
            <div className={`mt-6 flex flex-col gap-x-8 gap-y-3 transition-opacity duration-300 md:flex-row md:items-start md:justify-between ${i === at ? "" : "opacity-0"}`} aria-hidden={i !== at}>
              <div><h3 className="font-display text-[clamp(24px,2.4vw,30px)] leading-tight tracking-[-0.02em]">{f.name}</h3><p className="mt-1 max-w-[52ch]">{f.text}</p></div>
              <p className="flex shrink-0 flex-wrap gap-3 pt-1.5">{f.keys.map(k => <Keys key={k.join()} keys={k} />)}</p>
            </div>
          </article>
        ))}
      </div>
      <div className="mt-8 flex justify-center">
        <div className="flex items-center gap-2 rounded-full bg-white p-1.5 shadow-bar">
          <button type="button" className={round} disabled={at === 0} onClick={() => go(at - 1)} aria-label="Previous recording"><ArrowLeftIcon size={17} weight="bold" /></button>
          <div className="relative flex h-6 w-[min(200px,44vw)] gap-1 overflow-hidden">
            {films.map((f, i) => <button key={f.id} type="button" onClick={() => go(i)} aria-label={f.name} aria-current={i === at} className={`h-full flex-1 rounded-[5px] transition-colors duration-300 ${i === at ? "bg-ink/25" : "bg-ink/14 hover:bg-ink/25"}`} />)}
            <span ref={view} aria-hidden className="pointer-events-none absolute inset-y-0 rounded-[6px] shadow-[inset_0_0_0_2px_var(--color-accent)]" />
          </div>
          <button type="button" className={round} disabled={at === films.length - 1} onClick={() => go(at + 1)} aria-label="Next recording"><ArrowRightIcon size={17} weight="bold" /></button>
        </div>
      </div>
    </div>
  );
}
