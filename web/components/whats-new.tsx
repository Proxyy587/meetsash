"use client";
import { useEffect, useRef } from "react";
import type { Release } from "@/content/types";
import { Flaps } from "@/lib/flaps";
import { calm } from "@/lib/pane";
import { Glyph } from "./glyph";
import { Inline } from "./inline";

/** Everything in a release, on the departure board of the cable car station. A line turns over again when you point at it, and one does so by itself now and then. */
export function WhatsNew({ items }: { items: NonNullable<Release["added"]> }) {
  const board = useRef<HTMLUListElement>(null);
  const lines = items.map(({ icon, text }) => { const [, name, rest] = text.match(/^\*\*(.+?)\*\*,?\s*(.*)$/) ?? [null, text, ""]; return { icon, name: name.replace(/\.$/, ""), rest: rest.replace(/^./, c => c.toUpperCase()) }; });
  const wide = Math.max(...lines.map(l => l.name.length));

  useEffect(() => {
    const el = board.current!, off = new AbortController(), rows = [...el.children] as HTMLElement[], font = getComputedStyle(document.body).fontFamily;
    const flaps = rows.map(r => new Flaps(r.querySelector("canvas")!, r.querySelector("h3")!.textContent!.toUpperCase(), wide, font));
    let at = -1, timer = 0, hand = false, open = false;
    const light = (i: number, turn = true) => {
      if (i === at) return;
      if (at >= 0) { rows[at].removeAttribute("data-lit"); flaps[at].colour("#f6efdd"); }
      at = i; rows[i].dataset.lit = ""; flaps[i].colour("#ffb52e"); if (turn) flaps[i].turn();
    };
    const fit = new ResizeObserver(() => rows.forEach((r, i) => flaps[i].fit(r.querySelector<HTMLElement>("[data-flaps]")!.clientWidth)));
    fit.observe(el); el.dataset.ready = "";
    rows.forEach((r, i) => r.addEventListener("pointerenter", e => { if (e.pointerType === "mouse" && open) { hand = true; light(i); } }, { signal: off.signal }));
    el.addEventListener("pointerleave", () => { hand = false; }, { signal: off.signal });
    // Each line turns when it comes into view, so on a phone the board fills as you read down it.
    const show = new IntersectionObserver(es => es.filter(e => e.isIntersecting).forEach((e, n) => { show.unobserve(e.target); flaps[rows.indexOf(e.target as HTMLElement)].turn(n * 95); open = true; }), { threshold: 0.6 });
    document.fonts.ready.then(() => { if (!off.signal.aborted) rows.forEach(r => show.observe(r)); });
    const seen = new IntersectionObserver(([e]) => { clearInterval(timer); if (e.isIntersecting && !calm()) timer = window.setInterval(() => { if (!hand && open) light((at + 1) % rows.length); }, 3200); }, { threshold: 0.2 });
    seen.observe(el);
    return () => { off.abort(); clearInterval(timer); seen.disconnect(); show.disconnect(); fit.disconnect(); flaps.forEach(f => f.stop()); };
  }, [wide]);

  return (
    <div className="relative mt-20 md:mt-24">
      {/* It hangs from the same cable as everything else. */}
      <svg aria-hidden className="pointer-events-none absolute -top-[52px] left-1/2 h-[60px] w-screen -translate-x-1/2" fill="none"><path d="M0 0" /><line x1="0" y1="9" x2="100%" y2="9" stroke="#2a2140" strokeWidth="4.6" /><line x1="0" y1="8.4" x2="100%" y2="8.4" stroke="#8a92c0" strokeWidth="1.4" /></svg>
      {["left-[14%]", "right-[14%]"].map(s => <Grip key={s} className={`absolute -top-[60px] ${s}`} />)}
      <div className="relative rounded-panel border-[3.4px] border-[#2a2140] bg-ink p-2.5 text-left shadow-[inset_0_2px_0_rgb(255_255_255/.14),0_40px_60px_-34px_rgb(24_24_70/.55)] md:p-4">
        <ul ref={board} className="group/board divide-y divide-white/8">
          {lines.map(l => (
            <li key={l.name} className="group grid items-center gap-x-4 gap-y-2.5 px-2 py-3.5 transition-colors duration-300 [grid-template-columns:28px_1fr] data-lit:bg-white/4 lg:gap-x-5 lg:px-3.5 lg:py-2.5 lg:[grid-template-columns:30px_minmax(0,1.32fr)_minmax(0,1fr)]">
              <Glyph name={l.icon} size={28} weight={1.5} className="self-start text-white max-lg:mt-0.5 lg:self-center" />
              <div data-flaps="" className="relative min-w-0"><h3 className="text-[18px] font-semibold text-[#f6efdd] group-data-ready/board:sr-only">{l.name}</h3><canvas aria-hidden className="hidden group-data-ready/board:block" /></div>
              <p className="col-start-2 text-[15.5px] leading-[1.45] text-[#c3c9d6] lg:col-start-3 [&_a]:text-white [&_a]:decoration-white/40 [&_code]:bg-white/12 [&_code]:text-white"><Inline text={l.rest} /></p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** The part that holds on to the cable: two wheels and an arm. */
export const Grip = ({ className = "" }: { className?: string }) => (
  <svg aria-hidden width="60" height="66" viewBox="0 0 60 66" fill="none" className={`pointer-events-none ${className}`}>
    <path d="M30 18v46" stroke="#2a2140" strokeWidth="10" strokeLinecap="round" /><path d="M30 18v46" stroke="#6b6f96" strokeWidth="5" /><path d="M28.6 20v44" stroke="#b9c2e4" strokeWidth="1.6" />
    <rect x="11" y="13" width="38" height="15" rx="6" fill="#4a4c73" stroke="#2a2140" strokeWidth="2.6" /><rect x="15" y="15.5" width="22" height="3" rx="1.5" fill="#b9c2e4" />
    {[20, 40].map(x => <g key={x}><circle cx={x} cy="14" r="7" fill="#7f84ae" stroke="#2a2140" strokeWidth="2.6" /><circle cx={x} cy="14" r="2" fill="#2a2140" /></g>)}
  </svg>
);
