import { useCallback, useEffect, useRef } from "react";

/** A highlight that slides between the items of a row. It is one full-size layer, and only its clip moves. */
export function useGlide<T extends HTMLElement>(at: number | null) {
  const row = useRef<T>(null), glow = useRef<HTMLSpanElement>(null), rest = useRef(at);
  const to = useCallback((i: number | null) => {
    const el = row.current, g = glow.current, item = i === null ? null : el?.querySelectorAll<HTMLElement>("[data-glide]")[i];
    if (!el || !g) return;
    if (!item || !item.offsetWidth) { g.style.opacity = "0"; return; }
    const first = g.style.opacity !== "1";
    if (first) g.style.transition = "opacity 0.2s";
    g.style.clipPath = `inset(${item.offsetTop}px ${el.clientWidth - item.offsetLeft - item.offsetWidth}px ${el.clientHeight - item.offsetTop - item.offsetHeight}px ${item.offsetLeft}px round 999px)`;
    if (first) { g.getBoundingClientRect(); g.style.transition = ""; }
    g.style.opacity = "1";
  }, []);
  const back = useCallback(() => to(rest.current), [to]);
  useEffect(() => { rest.current = at; to(at); }, [at, to]);
  useEffect(() => { const fit = new ResizeObserver(back); fit.observe(row.current!); return () => fit.disconnect(); }, [back]);
  return { row, glow, to, back };
}
export const GLOW = "pointer-events-none absolute inset-0 opacity-0 transition-[clip-path,opacity] duration-[380ms] ease-out";
