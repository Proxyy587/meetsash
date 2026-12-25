"use client";
import { PauseIcon, PlayIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import type { Clip } from "@/lib/media";
import { calm } from "@/lib/pane";

export interface Chapter { id: string; name: string; text: string; clip: Clip }

/** One player, four short clips. It moves on by itself until you choose a chapter. */
export function Chapters({ chapters }: { chapters: Chapter[] }) {
  const [at, setAt] = useState(0), [playing, setPlaying] = useState(false), [auto, setAuto] = useState(true);
  const root = useRef<HTMLDivElement>(null), videos = useRef<(HTMLVideoElement | null)[]>([]), bars = useRef<(HTMLSpanElement | null)[]>([]), tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const seen = useRef(false), stopped = useRef(false), first = useRef(true);

  useEffect(() => {
    if (first.current) stopped.current = calm();
    videos.current.forEach((v, i) => {
      if (!v) return;
      if (i !== at) return v.pause();
      if (!first.current || v.preload === "none") v.currentTime = 0;
      v.preload = "auto";
      if (seen.current && !stopped.current) v.play().catch(() => {});
    });
    bars.current.forEach(b => b && (b.style.transform = "scaleX(0)"));
    first.current = false;
  }, [at]);

  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => {
      seen.current = e.isIntersecting;
      const v = videos.current.find(v => v?.dataset.on === "");
      if (e.isIntersecting && !stopped.current) v?.play().catch(() => {}); else v?.pause();
    }, { threshold: 0.35 });
    watch.observe(root.current!);
    return () => watch.disconnect();
  }, []);

  const choose = (i: number) => { setAuto(false); stopped.current = calm(); if (i === at) { const v = videos.current[i]; if (v) { v.currentTime = 0; if (!stopped.current) v.play().catch(() => {}); } } else setAt(i); };
  const toggle = () => { const v = videos.current[at]; if (!v) return; setAuto(false); stopped.current = !v.paused; if (v.paused) v.play().catch(() => {}); else v.pause(); };
  const ended = (v: HTMLVideoElement) => { if (auto) setAt((at + 1) % chapters.length); else { v.currentTime = 0; v.play().catch(() => {}); } };
  const key = (e: React.KeyboardEvent) => {
    const to = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: chapters.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); const i = (to + chapters.length) % chapters.length; choose(i); tabs.current[i]?.focus();
  };
  const now = chapters[at];

  return (
    <div ref={root} className="mt-8 grid gap-x-12 lg:mt-12 gap-y-6 lg:grid-cols-[300px_1fr] lg:items-center xl:-mr-[min(80px,(100vw-1240px)/2-20px)]">
      <div role="tablist" aria-label="What Sash can do" aria-orientation="vertical" onKeyDown={key} className="grid grid-cols-2 gap-x-5 max-lg:order-2 lg:grid-cols-1 lg:gap-y-2">
        {chapters.map((c, i) => (
          <button key={c.id} ref={el => { tabs.current[i] = el; }} role="tab" id={`tab-${c.id}`} type="button" aria-selected={i === at} aria-controls="film" tabIndex={i === at ? 0 : -1} onClick={() => choose(i)} className="group py-3 text-left lg:py-4">
            <span className={`heading block transition-colors duration-300 ${i === at ? "text-ink" : "text-quiet group-hover:text-ink"}`}>{c.name}</span>
            <span className={`mt-1 block text-[16px] leading-snug transition-colors duration-300 max-lg:hidden ${i === at ? "text-body" : "text-quiet"}`}>{c.text}</span>
            <span className={`mt-3 block h-0.5 overflow-hidden rounded-full transition-colors duration-300 ${i === at ? "bg-ink/12" : "bg-ink/8"}`}>
              <span ref={el => { bars.current[i] = el; }} className="block h-full origin-left scale-x-0 bg-accent transition-transform duration-300 ease-linear" />
            </span>
          </button>
        ))}
      </div>
      <div id="film" role="tabpanel" aria-labelledby={`tab-${now.id}`} className="min-w-0">
        <div className="relative overflow-hidden rounded-panel bg-tint max-sm:rounded-control shadow-panel" style={{ aspectRatio: `${now.clip.width} / ${now.clip.height}` }}>
          {chapters.map((c, i) => {
            const look = `absolute inset-0 size-full object-cover transition-opacity duration-500 ${i === at ? "opacity-100" : "opacity-0"}`;
            return c.clip.video ? (
              <video key={c.id} ref={el => { videos.current[i] = el; }} data-on={i === at ? "" : undefined} src={c.clip.video} poster={c.clip.poster ?? undefined} muted playsInline preload="none" aria-hidden={i !== at} aria-label={c.text}
                onPlay={() => i === at && setPlaying(true)} onPause={() => i === at && setPlaying(false)} onEnded={e => ended(e.currentTarget)}
                onTimeUpdate={e => { const v = e.currentTarget, b = bars.current[i]; if (i === at && b && v.duration) b.style.transform = `scaleX(${v.currentTime / v.duration})`; }} className={look} />
            ) : c.clip.poster && <img key={c.id} src={c.clip.poster} alt="" className={look} />;
          })}
          {now.clip.video && <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="absolute top-2 right-2 grid size-9 place-items-center rounded-control bg-night/85 text-white transition-colors duration-200 hover:bg-night focus-visible:outline-white sm:top-3 sm:right-3 sm:size-11">{playing ? <PauseIcon size={18} weight="fill" /> : <PlayIcon size={18} weight="fill" />}</button>}
        </div>
        <p className="mt-4 min-h-14 text-ink lg:hidden">{now.text}</p>
      </div>
    </div>
  );
}
