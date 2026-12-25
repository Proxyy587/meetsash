"use client";
import { ArrowsOutSimpleIcon, PauseIcon, PlayIcon, XIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Clip } from "@/lib/media";
import { calm } from "@/lib/pane";
import { Scrub } from "./scrub";

export const filmButton = "grid size-9 place-items-center rounded-full bg-night/85 text-white transition-[background-color,transform] duration-300 ease-spring hover:scale-106 hover:bg-night active:scale-95 focus-visible:outline-white sm:size-11";

/** The demo film, with its controls at the top because key captions sit along its lower edge. */
export function HeroFilm({ clip }: { clip: Clip }) {
  const video = useRef<HTMLVideoElement>(null), large = useRef<HTMLVideoElement>(null), dialog = useRef<HTMLDialogElement>(null);
  const [playing, setPlaying] = useState(false), stopped = useRef(false), film = useCallback(() => video.current, []);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    stopped.current = calm();
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting && !stopped.current) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.12 });
    seen.observe(v);
    return () => seen.disconnect();
  }, []);

  const toggle = () => { const v = video.current!; stopped.current = !v.paused; if (v.paused) v.play().catch(() => {}); else v.pause(); };
  const expand = () => { const v = video.current!, l = large.current!; v.pause(); l.src = clip.video!; l.currentTime = v.currentTime; dialog.current!.showModal(); l.play().catch(() => {}); };
  const closed = () => { const v = video.current!, l = large.current!; l.pause(); v.currentTime = l.currentTime; if (!stopped.current) v.play().catch(() => {}); };

  return (
    <div>
      <div className="relative overflow-hidden rounded-panel bg-[#2a2f63] shadow-[0_0_0_1px_rgb(16_19_26/0.14),0_40px_80px_-40px_rgb(16_19_26/0.5)] max-sm:rounded-control" style={{ aspectRatio: `${clip.width} / ${clip.height}` }}>
        {clip.video ? (
          <video ref={video} src={clip.video} poster={clip.poster ?? undefined} width={clip.width} height={clip.height} muted loop playsInline preload="none" onClick={toggle} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} aria-label="Sash sliding real windows along the strip on a Mac" className="block size-full cursor-pointer object-cover" />
        ) : clip.poster && <img src={clip.poster} width={clip.width} height={clip.height} alt="Windows side by side on the strip" className="block size-full object-cover" />}
        {clip.video && (
          <div className="absolute top-2 right-2 flex gap-1.5 sm:top-3.5 sm:right-3.5 sm:gap-2">
            <button type="button" onClick={toggle} aria-label={playing ? "Pause the film" : "Play the film"} className={filmButton}>{playing ? <PauseIcon size={18} weight="fill" /> : <PlayIcon size={18} weight="fill" />}</button>
            <button type="button" onClick={expand} aria-label="Watch it large" className={filmButton}><ArrowsOutSimpleIcon size={18} weight="bold" /></button>
          </div>
        )}
      </div>
      {clip.video && <Scrub video={film} label="Position in the film" className="mx-auto mt-3 w-[min(420px,80%)]" />}
      {clip.video && (
        <dialog ref={dialog} className="film" aria-label="Demo film" onClose={closed} onClick={e => e.target === e.currentTarget && e.currentTarget.close()}>
          <video ref={large} muted loop playsInline controls preload="none" className="block w-full rounded-panel bg-night" style={{ aspectRatio: `${clip.width} / ${clip.height}` }} />
          <form method="dialog" className="absolute top-3 right-3"><button aria-label="Close" className={filmButton}><XIcon size={18} weight="bold" /></button></form>
        </dialog>
      )}
    </div>
  );
}
