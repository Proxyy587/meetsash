"use client";
import { PauseIcon, PlayIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { GLOW, useGlide } from "@/lib/glide";
import type { Clip } from "@/lib/media";
import { calm } from "@/lib/pane";
import { filmButton } from "./hero-film";
import { Keys } from "./keys";
import { Scrub } from "./scrub";

export interface Chapter { id: string; name: string; text: string; keys: { keys: string[]; does: string }[]; clip: Clip }

/** One player, four short films. It moves on by itself until you choose a chapter. */
export function Chapters({ chapters }: { chapters: Chapter[] }) {
  const [at, setAt] = useState(0), [playing, setPlaying] = useState(false), [auto, setAuto] = useState(true), [tip, setTip] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null), videos = useRef<(HTMLVideoElement | null)[]>([]), tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const seen = useRef(false), stopped = useRef(false), first = useRef(true), keep = useRef(false), current = useRef(0);
  const { row, glow, to, back } = useGlide<HTMLDivElement>(at);
  const now = chapters[at];

  useEffect(() => {
    if (first.current) stopped.current = calm();
    current.current = at; setTip(null);
    videos.current.forEach((v, i) => {
      if (!v) return;
      if (i !== at) return v.pause();
      if (!first.current && !keep.current) v.currentTime = 0;
      if (!first.current) v.preload = "auto";
      if (seen.current && !stopped.current && !keep.current) v.play().catch(() => {});
    });
    first.current = keep.current = false;
  }, [at]);

  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => {
      seen.current = e.isIntersecting;
      const v = videos.current[current.current];
      if (e.isIntersecting && !stopped.current) v?.play().catch(() => {}); else v?.pause();
    }, { threshold: 0.35 });
    watch.observe(root.current!);
    return () => watch.disconnect();
  }, []);

  const play = (v: HTMLVideoElement | null) => { if (v && !stopped.current) v.play().catch(() => {}); };
  const choose = (i: number) => { setAuto(false); stopped.current = calm(); if (i === at) { const v = videos.current[i]; if (v) v.currentTime = 0; play(v); } else setAt(i); };
  const toggle = () => { const v = videos.current[at]; if (!v) return; setAuto(false); stopped.current = !v.paused; if (v.paused) v.play().catch(() => {}); else v.pause(); };
  const ended = (v: HTMLVideoElement) => { if (auto) setAt((at + 1) % chapters.length); else { v.currentTime = 0; play(v); } };
  // Taking hold of another chapter's bar brings that chapter up at the place you grabbed.
  const grab = (i: number) => { setAuto(false); if (i !== at) { keep.current = true; stopped.current = true; setAt(i); } };

  const step = (e: React.KeyboardEvent) => {
    const go = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: chapters.length - 1 }[e.key];
    if (go === undefined) return;
    e.preventDefault(); const i = (go + chapters.length) % chapters.length; choose(i); tabs.current[i]?.focus();
  };
  const press = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const n = Number(e.key);
    if (n >= 1 && n <= chapters.length) choose(n - 1);
    else if (e.key === " " && e.target === e.currentTarget) { e.preventDefault(); toggle(); }
  };

  return (
    <div ref={root} tabIndex={0} role="group" aria-label={`Four short films. Press 1 to ${chapters.length} to choose one, and Space to pause.`} onKeyDown={press} className="mt-10 rounded-panel outline-offset-8">
      <div className="mx-auto w-[min(600px,100%)]">
        <div ref={row} role="tablist" aria-label="What Sash can do" onKeyDown={step} onPointerLeave={back} className="relative grid grid-cols-4 rounded-full bg-[#e6eaf0] p-1">
          <span ref={glow} aria-hidden className={`${GLOW} bg-white`} />
          {chapters.map((c, i) => <button key={c.id} ref={el => { tabs.current[i] = el; }} data-glide role="tab" id={`tab-${c.id}`} type="button" aria-selected={i === at} aria-controls="film" tabIndex={i === at ? 0 : -1} onPointerEnter={e => e.pointerType === "mouse" && to(i)} onClick={() => choose(i)} className={`relative h-10 rounded-full text-[15px] font-medium transition-colors duration-200 hover:text-ink ${i === at ? "text-ink" : "text-quiet"}`}>{c.name}</button>)}
        </div>
        <div className="mt-1 grid grid-cols-4 gap-3 px-4">
          {chapters.map((c, i) => c.clip.video ? <Scrub key={c.id} video={() => videos.current[i]} label={`Position in ${c.name}`} onHold={() => grab(i)} /> : <span key={c.id} />)}
        </div>
      </div>

      <div id="film" role="tabpanel" aria-labelledby={`tab-${now.id}`} className="mt-4">
        <div className="relative overflow-hidden rounded-panel bg-tint shadow-panel max-sm:rounded-control" style={{ aspectRatio: `${now.clip.width} / ${now.clip.height}` }}>
          {chapters.map((c, i) => {
            const look = `absolute inset-0 size-full object-cover transition-opacity duration-500 ${i === at ? "opacity-100" : "pointer-events-none opacity-0"}`;
            return c.clip.video ? (
              <video key={c.id} ref={el => { videos.current[i] = el; }} src={c.clip.video} poster={c.clip.poster ?? undefined} muted playsInline preload="none" aria-hidden={i !== at} aria-label={c.text} onClick={toggle}
                onPlay={() => i === current.current && setPlaying(true)} onPause={() => i === current.current && setPlaying(false)} onEnded={e => ended(e.currentTarget)} className={`${look} cursor-pointer`} />
            ) : c.clip.poster && <img key={c.id} src={c.clip.poster} alt="" className={look} />;
          })}
          {now.clip.video && <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className={`${filmButton} absolute top-2 right-2 sm:top-3.5 sm:right-3.5`}>{playing ? <PauseIcon size={18} weight="fill" /> : <PlayIcon size={18} weight="fill" />}</button>}
        </div>
        <div className="mt-6 flex min-h-[88px] flex-col items-center gap-3 text-center">
          <div onPointerLeave={() => setTip(null)} className="flex flex-wrap justify-center gap-2">
            {now.keys.map((k, i) => <button key={`${now.id}${i}`} type="button" aria-label={k.does} onPointerEnter={() => setTip(i)} onFocus={() => setTip(i)} onBlur={() => setTip(null)} onClick={() => setTip(i)} className={`keys-press rounded-full px-3 py-2 transition-colors duration-200 ${tip === i ? "bg-tint" : ""}`}><Keys keys={k.keys} /></button>)}
          </div>
          <p aria-live="polite" className="text-ink">{tip === null ? now.text : now.keys[tip].does}</p>
        </div>
      </div>
    </div>
  );
}
