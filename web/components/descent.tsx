"use client";
import { useEffect, useRef } from "react";
import { calm } from "@/lib/pane";
import { asset } from "@/lib/site";

const art = (n: string) => `url(${asset(`/scene/${n}.webp`)})`;
/** The cable runs from the page, top left, to the evening, bottom right. In shares of the box. */
const LINE = { x0: -0.06, y0: 0.06, x1: 1.06, y1: 0.6 };

/** The way down from the page to the footer: through three banks of cloud, from daylight into dusk, with one cabin riding along. Scrolling drives all of it. */
export function Descent() {
  const root = useRef<HTMLDivElement>(null), cabin = useRef<HTMLDivElement>(null), dusk = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = root.current!, car = cabin.current!, veils = [...el.querySelectorAll<HTMLElement>("[data-veil]")], still = calm();
    let raf = 0, last = 0, at = -1, swing = 0, turn = 0, seen = false;
    const frame = (t: number) => {
      const dt = Math.min(0.034, (t - last) / 1000 || 0.016), r = el.getBoundingClientRect(), W = r.width, H = r.height; last = t;
      // 0 when the clouds come into view, 1 when they have gone.
      const to = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + H))), was = at;
      at = at < 0 || still ? to : at + (to - at) * (1 - Math.exp(-dt * 11));
      veils.forEach(v => { const k = Number(v.dataset.veil); v.style.transform = `translate3d(${(-(at * 60 * k) - W * 0.02).toFixed(1)}px,${((0.5 - at) * 92 * k).toFixed(1)}px,0)`; });
      const p = -0.1 + at * 1.25, x = (LINE.x0 + (LINE.x1 - LINE.x0) * p) * W, y = (LINE.y0 + (LINE.y1 - LINE.y0) * p) * H;
      turn += (-swing * 30 - turn * 2.2 - (was < 0 ? 0 : (at - was) / dt) * 190) * dt; swing = still ? 0 : Math.max(-16, Math.min(16, swing + turn * dt));
      const u = Math.max(0.5, Math.min(0.86, W / 1500));
      car.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${swing.toFixed(2)}deg) scale(${u}) translate(-50%,-25px)`;
      dusk.current!.style.opacity = String(Math.min(1, Math.max(0, (p - 0.3) * 4)));
      raf = seen && (Math.abs(to - at) > 0.0004 || Math.abs(turn) > 0.05 || Math.abs(swing) > 0.05) ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => { if (seen && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); else at = -1; }, { rootMargin: "120px" });
    const fit = new ResizeObserver(wake);
    view.observe(el); fit.observe(el); addEventListener("scroll", wake, { passive: true });
    return () => { view.disconnect(); fit.disconnect(); removeEventListener("scroll", wake); cancelAnimationFrame(raf); };
  }, []);

  const veil = "pointer-events-none absolute left-0 w-[calc(100%+max(100vw,1300px))] h-[max(28.33vw,368px)] bg-[length:auto_100%] bg-repeat-x will-change-transform";
  return (
    <div ref={root} aria-hidden className="relative h-[max(40vw,520px)] overflow-x-clip bg-[#0f1130]">
      <Stars className="absolute inset-x-0 bottom-0 h-1/2" seed={3} />
      <div className={`${veil} top-[max(11vw,143px)]`} data-veil="0.35" style={{ backgroundImage: art("veil-2") }} />
      <svg className="absolute inset-0 size-full overflow-visible" fill="none"><line x1={`${LINE.x0 * 100}%`} y1={`${LINE.y0 * 100}%`} x2={`${LINE.x1 * 100}%`} y2={`${LINE.y1 * 100}%`} stroke="#2a2140" strokeWidth="4.6" /><line x1={`${LINE.x0 * 100}%`} y1={`${LINE.y0 * 100}%`} x2={`${LINE.x1 * 100}%`} y2={`${LINE.y1 * 100}%`} stroke="#8a92c0" strokeWidth="1.5" /></svg>
      <div ref={cabin} className="absolute top-0 left-0 h-[270px] w-[310px] origin-top-left will-change-transform">
        <img src={asset("/scene/day-d.webp")} alt="" loading="lazy" className="absolute inset-0 size-full max-w-none" />
        <img ref={dusk} src={asset("/scene/dusk-d.webp")} alt="" loading="lazy" className="absolute inset-0 size-full max-w-none opacity-0" />
      </div>
      <div className={`${veil} top-[max(3vw,40px)]`} data-veil="1" style={{ backgroundImage: art("veil-1") }} />
      <div className={`${veil} top-[max(-8vw,-120px)]`} data-veil="1.5" style={{ backgroundImage: `linear-gradient(var(--color-page) 22%, transparent 62%), ${art("veil-0")}`, backgroundSize: "100% 100%, auto 100%" }} />
    </div>
  );
}

/** A few stars, always in the same places. */
export function Stars({ className = "", seed = 1, count = 34 }: { className?: string; seed?: number; count?: number }) {
  let n = seed * 7919;
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  return (
    <svg className={`pointer-events-none w-full ${className}`}>
      {Array.from({ length: count }, (_, i) => <circle key={i} cx={`${(r() * 100).toFixed(2)}%`} cy={`${(r() * 100).toFixed(2)}%`} r={(0.6 + r() * 0.9).toFixed(2)} fill="#fff" opacity={(0.25 + r() * 0.55).toFixed(2)} className={i % 4 ? undefined : "twinkle"} style={i % 4 ? undefined : { animationDelay: `${(r() * 5).toFixed(1)}s` }} />)}
    </svg>
  );
}
