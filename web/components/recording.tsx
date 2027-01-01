"use client";
import { useEffect, useRef, useState } from "react";
import type { Clip } from "@/lib/media";
import { calm } from "@/lib/pane";
import { Glyph } from "./glyph";

/** A real recording that plays while you can see it. Click it to stop or start. */
export function Recording({ clip, label }: { clip: Clip; label: string }) {
  const video = useRef<HTMLVideoElement>(null), stopped = useRef(false), [playing, setPlaying] = useState(false);
  useEffect(() => {
    const v = video.current!; stopped.current = calm();
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting && !stopped.current) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.4 });
    seen.observe(v); return () => seen.disconnect();
  }, []);
  if (!clip.video) return null;
  return (
    <button type="button" aria-label={`${playing ? "Stop" : "Play"} the recording: ${label}`} onClick={() => { const v = video.current!; stopped.current = !v.paused; if (v.paused) v.play().catch(() => {}); else v.pause(); }} className="relative mt-5 block w-full overflow-hidden rounded-control shadow-panel">
      <video ref={video} src={clip.video} poster={clip.poster ?? undefined} width={clip.width} height={clip.height} muted loop playsInline preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} className="block h-auto w-full" />
      <span className={`absolute inset-0 grid place-items-center bg-night/25 transition-opacity duration-300 ${playing ? "opacity-0" : ""}`}><span className="grid size-14 place-items-center rounded-full bg-white text-ink shadow-bar"><Glyph name="play" size={22} /></span></span>
    </button>
  );
}
