"use client";
import { useEffect, useRef } from "react";

const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** A progress bar for a film that you can drag. `video` gives the film it belongs to, once there is one. */
export function Scrub({ video, label, onHold, className = "" }: { video: () => HTMLVideoElement | null; label: string; onHold?: () => void; className?: string }) {
  const bar = useRef<HTMLDivElement>(null), fill = useRef<HTMLSpanElement>(null), knob = useRef<HTMLSpanElement>(null), get = useRef(video), hold = useRef(onHold);
  get.current = video; hold.current = onHold;

  useEffect(() => {
    const el = bar.current!;
    let raf = 0, held = -1, was = false, want: number | null = null, shown = "";
    const show = (f: number) => {
      fill.current!.style.transform = `scaleX(${f})`; knob.current!.style.transform = `translate3d(${f * el.clientWidth}px,0,0)`;
      const n = String(Math.round(f * 100)); if (n !== shown) { shown = n; const d = get.current()?.duration; el.setAttribute("aria-valuenow", n); el.setAttribute("aria-valuetext", d ? `${time(f * d)} of ${time(d)}` : "Not started"); }
    };
    const loop = () => { const v = get.current(); if (held < 0 && v) show(v.duration ? v.currentTime / v.duration : 0); raf = requestAnimationFrame(loop); };
    const seen = new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) raf = requestAnimationFrame(loop); }); seen.observe(el);

    // One jump at a time: the next one starts when the film has caught up.
    const jump = (v: HTMLVideoElement) => { if (want === null || v.seeking || !v.duration) return; v.currentTime = Math.min(want * v.duration, v.duration - 0.05); want = null; };
    const ready = (v: HTMLVideoElement) => { if (v.preload !== "auto") v.preload = "auto"; v.onseeked = v.onloadedmetadata = () => jump(v); jump(v); };
    const seek = (e: PointerEvent) => { const b = el.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), v = get.current(); want = f; show(f); if (v) ready(v); };
    const down = (e: PointerEvent) => { if (e.button) return; hold.current?.(); held = e.pointerId; el.setPointerCapture(held); const v = get.current(); was = !!v && !v.paused; v?.pause(); el.dataset.held = ""; seek(e); };
    const move = (e: PointerEvent) => { if (e.pointerId === held) seek(e); };
    const up = (e: PointerEvent) => { if (e.pointerId !== held) return; held = -1; delete el.dataset.held; if (was) get.current()?.play().catch(() => {}); };
    const key = (e: KeyboardEvent) => { const v = get.current(), by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (!v || !by) return; e.preventDefault(); e.stopPropagation(); hold.current?.(); if (!v.duration) return ready(v); want = Math.max(0, Math.min(1, (v.currentTime + by) / v.duration)); ready(v); };
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("keydown", key);
    return () => { cancelAnimationFrame(raf); seen.disconnect(); el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); el.removeEventListener("keydown", key); };
  }, []);

  return (
    <div ref={bar} role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} className={`group/bar relative flex h-7 cursor-pointer touch-none items-center rounded-full ${className}`}>
      <span className="h-1 w-full overflow-hidden rounded-full bg-ink/12 transition-transform duration-200 group-hover/bar:scale-y-150 group-data-held/bar:scale-y-150"><span ref={fill} style={{ transform: "scaleX(0)" }} className="block h-full origin-left bg-accent" /></span>
      <span ref={knob} aria-hidden className="absolute top-1/2 left-0"><span className="absolute -top-[7px] -left-[7px] size-3.5 scale-0 rounded-full bg-accent shadow-[0_0_0_2px_#fff,0_2px_6px_rgb(16_19_26/0.3)] transition-transform duration-300 ease-spring group-hover/bar:scale-100 group-focus-visible/bar:scale-100 group-data-held/bar:scale-115" /></span>
    </div>
  );
}
