"use client";
import { useEffect, useRef } from "react";
import type { Release } from "@/content/types";
import { calm } from "@/lib/pane";
import { Glyph } from "./glyph";
import { Inline } from "./inline";

/** Everything in a release. The focus border goes to the one you point at, as it does between windows, and walks by itself until then. */
export function WhatsNew({ items }: { items: NonNullable<Release["added"]> }) {
  const list = useRef<HTMLUListElement>(null), ring = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = list.current!, r = ring.current!, cells = [...el.querySelectorAll<HTMLElement>("[data-cell]")], off = new AbortController();
    let at = 0, hand = false, timer = 0;
    const go = (i: number) => {
      cells[at].removeAttribute("data-lit"); at = i; const c = cells[i]; c.setAttribute("data-lit", "");
      r.style.width = `${c.offsetWidth}px`; r.style.height = `${c.offsetHeight}px`; r.style.transform = `translate3d(${c.offsetLeft}px,${c.offsetTop}px,0)`; r.style.opacity = "1";
    };
    cells.forEach((c, i) => c.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { hand = true; go(i); } }, { signal: off.signal }));
    el.addEventListener("pointerleave", () => { hand = false; }, { signal: off.signal });
    const seen = new IntersectionObserver(([e]) => { clearInterval(timer); if (e.isIntersecting && !calm()) timer = window.setInterval(() => { if (!hand) go((at + 1) % cells.length); }, 2200); }, { threshold: 0.2 });
    const fit = new ResizeObserver(() => go(at)); fit.observe(el); seen.observe(el);
    return () => { off.abort(); clearInterval(timer); seen.disconnect(); fit.disconnect(); };
  }, []);
  return (
    <ul ref={list} className="relative mt-10 grid sm:grid-cols-2 md:mt-12 lg:grid-cols-4">
      {items.map(({ icon, text }) => {
        const [, name, rest] = text.match(/^\*\*(.+?)\*\*,?\s*(.*)$/) ?? [null, text, ""];
        return (
          <li key={text} data-cell="" className="group rounded-[20px] p-5 max-sm:flex max-sm:gap-4 max-sm:py-4 max-sm:text-left">
            <Glyph name={icon} size={34} weight={1.4} className="text-ink sm:mx-auto max-sm:size-7" />
            <div><h3 className="mt-3.5 text-[17px] leading-snug font-semibold tracking-[-0.015em] max-sm:mt-0">{name.replace(/\.$/, "")}</h3><p className="mt-1 text-[15.5px] leading-normal text-balance"><Inline text={rest.replace(/^./, c => c.toUpperCase())} /></p></div>
          </li>
        );
      })}
      <li aria-hidden role="presentation"><span ref={ring} className="pointer-events-none absolute top-0 left-0 rounded-[20px] opacity-0 shadow-[inset_0_0_0_3px_var(--color-accent)] transition-[transform,width,height,opacity] duration-[420ms] ease-out" /></li>
    </ul>
  );
}
