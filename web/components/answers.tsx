"use client";
import { useEffect, useRef } from "react";
import { calm } from "@/lib/pane";
import { Inline } from "./inline";

export type Rider = "man" | "cat" | "hat" | "kid";
type Paint = "red" | "blue" | "gold" | "green" | "cream";
export interface Answer { q: string; a: string; paint: Paint; riders: (Rider | null)[] }

/** The cabin paints of the big scenes, one step darker where white letters sit on them. */
const PAINT: Record<Paint, { bar: string; low: string; text: string }> = {
  red: { bar: "#cc3520", low: "#93233a", text: "#fff" }, blue: { bar: "#3a56a3", low: "#29305f", text: "#fff" }, green: { bar: "#2f6656", low: "#1e3a4a", text: "#fff" },
  gold: { bar: "#f0b04a", low: "#c07a2c", text: "#2a2140" }, cream: { bar: "#f7e7c9", low: "#c9a994", text: "#2a2140" },
};

/** How far the cabins still have to go when they come into view, in points. Short, so the text can be read at once. */
const GLIDE = 110;

/** One cabin for each question, hanging from a cable. They are in place before you get there, glide the last bit as you arrive, and swing when you brush past, push them or scroll. */
export function Answers({ items }: { items: Answer[] }) {
  const root = useRef<HTMLDListElement>(null), cable = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = root.current!, svg = cable.current!, cars = [...el.querySelectorAll<HTMLElement>("[data-car]")], off = new AbortController(), o = { signal: off.signal }, still = calm();
    const s = cars.map(car => ({ car, x: 0, y: 0, mid: 0, top: 0, row: 0, away: still ? 0 : 1, pace: 0, late: 0, swing: 0, turn: 0 }));
    let raf = 0, last = 0, W = 0, seen = false, come = still, scrolled = scrollY;
    const draw = () => s.forEach(c => { c.car.style.transform = `translate3d(${(c.away * GLIDE).toFixed(1)}px,${c.y.toFixed(1)}px,0) rotate(${c.swing.toFixed(3)}deg)`; c.car.style.visibility = ""; });
    const measure = () => {
      W = innerWidth; const left = el.getBoundingClientRect().left, tops = [...new Set(s.map(c => c.car.parentElement!.offsetTop))], dip = Math.min(24, W * 0.018), at = (x: number) => dip * 4 * (x / W) * (1 - x / W);
      s.forEach(c => { const p = c.car.parentElement!; c.mid = left + p.offsetLeft + p.offsetWidth / 2; c.top = p.offsetTop; c.y = at(c.mid); });
      svg.style.width = `${W}px`; svg.style.left = `${-left}px`;
      const d = tops.map(t => Array.from({ length: 41 }, (_, i) => `${i ? "L" : "M"}${(W * i) / 40} ${(t + 14 + at((W * i) / 40)).toFixed(1)}`).join("")).join("");
      svg.querySelectorAll("path").forEach(p => p.setAttribute("d", d)); draw();
    };
    const frame = (t: number) => {
      const dt = Math.min(0.034, (t - last) / 1000 || 0.016); last = t; let busy = false;
      for (const c of s) {
        if (come && c.away) {
          if (c.late > 0) { c.late -= dt; busy = true; continue; }
          const pull = -c.away * 34 - c.pace * 8.6; c.pace += pull * dt; c.away += c.pace * dt; c.turn += pull * dt * 9;
          if (Math.abs(c.away) < 0.003 && Math.abs(c.pace) < 0.02) { c.away = 0; c.pace = 0; }
          busy = true;
        }
        c.turn += (-c.swing * 30 - c.turn * 2.3) * dt; c.swing = Math.max(-15, Math.min(15, c.swing + c.turn * dt));
        if (Math.abs(c.turn) + Math.abs(c.swing) < 0.03) { c.turn = 0; c.swing = 0; } else busy = true;
      }
      draw(); raf = busy && seen ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => { if (!raf && seen) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const push = (c: (typeof s)[number], by: number) => { if (!still) { c.turn = Math.max(-70, Math.min(70, c.turn + by)); wake(); } };
    s.forEach(c => {
      c.car.addEventListener("pointermove", e => { if (e.pointerType === "mouse" && !e.buttons) push(c, Math.max(-40, Math.min(40, -e.movementX)) * 0.16); }, o);
      c.car.addEventListener("click", e => { if (getSelection()?.isCollapsed !== false && !(e.target as Element).closest("a")) push(c, e.clientX < c.mid ? -46 : 46); }, o);
    });
    addEventListener("scroll", () => { const d = scrollY - scrolled; scrolled = scrollY; if (seen) s.forEach((c, i) => push(c, Math.max(-60, Math.min(60, d)) * (i % 2 ? 0.1 : -0.1))); }, { ...o, passive: true });
    const view = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen && !come) { come = true; s.forEach((c, i) => { c.late = 0.03 * i; }); }
      wake();
    });
    const fit = new ResizeObserver(measure); measure(); fit.observe(el); view.observe(el);
    return () => { off.abort(); view.disconnect(); fit.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  return (
    <dl ref={root} className="relative mx-auto mt-10 grid w-[min(1160px,100%-32px)] gap-x-7 gap-y-12 sm:grid-cols-2 md:mt-12 lg:grid-cols-3">
      <div aria-hidden role="presentation" className="contents"><svg ref={cable} className="pointer-events-none absolute top-0 h-full overflow-visible" fill="none"><path stroke="#2a2140" strokeWidth="4.6" /><path stroke="#8a92c0" strokeWidth="1.4" transform="translate(0 -.8)" /></svg></div>
      {items.map(({ q, a, paint, riders }) => (
        <div key={q} className="flex">
          <div data-car="" className="flex w-full origin-[50%_14px] flex-col will-change-transform" style={{ "--bar": PAINT[paint].bar, "--low": PAINT[paint].low } as React.CSSProperties}>
            <Hanger />
            <div className="relative -mt-1 flex grow flex-col rounded-[22px_22px_34px_34px] border-[3.4px] border-[#2a2140] bg-(--low) shadow-[0_34px_44px_-30px_rgb(30_30_80/.6)]">
              <div className="flex grow flex-col overflow-hidden rounded-[18px_18px_30px_30px] pb-[13px]">
              <dt className="flex items-center gap-3.5 border-b-[2.6px] border-[#2a2140]/70 bg-(--bar) px-4 py-2.5 text-[17px] leading-snug font-semibold tracking-[-0.015em] shadow-[inset_0_3px_0_rgb(255_255_255/.35)]" style={{ color: PAINT[paint].text }}>
                <span aria-hidden className="flex shrink-0 gap-[5px]">{["#ff6259", "#ffc130", "#33cc4b"].map(c => <i key={c} className="size-[11px] rounded-full border-[1.8px] border-[#2a2140]" style={{ background: c }} />)}</span>{q}
              </dt>
              <dd className="flex grow flex-col justify-between gap-4 bg-[#fdf6e6] px-4 pt-3.5 pb-3 text-left text-[16.5px] leading-[1.5] text-[#3a3550]">
                <p><Inline text={a} /></p>
                <span aria-hidden className="grid auto-cols-fr grid-flow-col gap-2.5">{riders.map((r, i) => <Window key={i} rider={r} />)}</span>
              </dd>
              <span aria-hidden className="block h-[5px] border-t-[2.4px] border-[#2a2140]/60" />
              </div>
              <span aria-hidden className="absolute inset-x-6 -bottom-[11px] h-2.5 rounded-b-md border-[2.6px] border-t-0 border-[#2a2140] bg-[#4a4c73]" />
            </div>
          </div>
        </div>
      ))}
    </dl>
  );
}

const Hanger = () => (
  <svg aria-hidden viewBox="0 0 200 78" width="200" height="78" fill="none" strokeLinecap="round" className="mx-auto shrink-0">
    {[["#2a2140", 10], ["#6b6f96", 5], ["#b9c2e4", 1.6]].map(([c, w]) => <path key={c} d="M100 24 32 80M100 24l68 56M66 52h68" stroke={c as string} strokeWidth={w} />)}
    <rect x="81" y="13" width="38" height="15" rx="6" fill="#4a4c73" stroke="#2a2140" strokeWidth="2.6" /><rect x="85" y="15.5" width="22" height="3" rx="1.5" fill="#b9c2e4" />
    {[90, 110].map(x => <g key={x}><circle cx={x} cy="14" r="7" fill="#7f84ae" stroke="#2a2140" strokeWidth="2.6" /><circle cx={x} cy="14" r="2" fill="#2a2140" /></g>)}
  </svg>
);

/** A cabin window by day. Passengers look up when you point at their cabin. */
const Window = ({ rider }: { rider: Rider | null }) => (
  <span className="relative block h-[52px] overflow-hidden rounded-[9px] border-[2.6px] border-[#2a2140] bg-linear-to-b from-[#4c78c9] via-[#8db6ea] via-65% to-[#d4e5f8]">
    <svg viewBox="0 0 60 50" className="absolute bottom-0 left-1/2 h-[50px] w-[60px] -translate-x-1/2" fill="#3b4c86">
      {rider && <g transform="translate(30 50)">{RIDERS[rider]}</g>}
    </svg>
    <span className="absolute inset-x-0 top-[46%] h-[3px] bg-[#fdf6e6] shadow-[0_1.5px_0_rgb(42_33_64/.35)]" /><span className="absolute inset-0 bg-[linear-gradient(115deg,transparent_38%,rgb(255_255_255/.3)_38%_50%,transparent_50%)]" />
  </span>
);
export const RIDERS: Record<Rider, React.ReactNode> = {
  man: <><path d="M-15 2C-15 -13 -9 -17 0 -17S15 -13 15 2z" /><path d="M-3 -20h6v6h-6z" /><circle cy="-25" r="8.6" /><path d="M-9 -26q-1 -10 9 -10t9.4 9q-5 -4 -9.4 -4t-9 5z" style={{ fill: "var(--hair, #2c355f)" }} /></>,
  hat: <><path d="M-15 2C-15 -12 -9 -16 0 -16S15 -12 15 2z" /><circle cy="-23" r="8.5" /><path d="M-13 -27h26v3h-26zM-8 -28q0 -10 8 -10t8 10z" fill="#e05a3e" /></>,
  kid: <><path d="M-10 2C-10 -7 -6 -10 0 -10S10 -7 10 2z" /><circle cy="-16" r="7.2" /><path d="M4 -22q7 -1 8 6l-4 -1z" /></>,
  cat: <g style={{ fill: "var(--hair, #2c355f)" }}><path d="M-9 2C-10 -9 -8 -14 -6 -16L-7 -25L-2.5 -21.5H2.5L7 -25L6 -16C8 -14 10 -9 9 2z" /><path d="M8 0q9 -4 7 -14" fill="none" style={{ fill: "none", stroke: "var(--hair, #2c355f)" }} strokeWidth="3" strokeLinecap="round" /></g>,
};
