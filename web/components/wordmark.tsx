"use client";
import { useEffect, useRef } from "react";
import { calm } from "@/lib/pane";
import { LETTERS } from "./logo";

const [S, a, s, h, hole] = LETTERS.split(/(?<=Z)(?=M)/);
// Each letter: its outline, where it starts and ends, and the part between its stems that may stretch, so strokes keep their weight.
const GLYPHS = [{ d: S, from: 122, to: 166.3, a: 134, b: 156 }, { d: a + hole, from: 171.6, to: 215.4, a: 182, b: 205 }, { d: s, from: 220.3, to: 255.4, a: 231.2, b: 245 }, { d: h, from: 260.7, to: 299.2, a: 271, b: 288.8 }]
  .map(g => ({ ...g, parts: g.d.split(/(-?[\d.]+ -?[\d.]+)/).map(t => (/^-?[\d.]+ /.test(t) ? t.split(" ").map(Number) : t)) }));
const wide = (g: (typeof GLYPHS)[number], by: number) => g.parts.map(t => (typeof t === "string" ? t : `${(t[0] + by * Math.max(0, Math.min(1, (t[0] - g.a) / (g.b - g.a)))).toFixed(2)} ${t[1]}`)).join("");
const WIDER = 25;

/** The name, set as windows on a strip. A letter you point at gets wider and pushes the others, and the row can be dragged. */
export function Wordmark({ className = "" }: { className?: string }) {
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = svg.current!, letters = [...el.querySelectorAll("path")], shown = GLYPHS.map(() => 0);
    const w = GLYPHS.map(() => 0), v = GLYPHS.map(() => 0); let on = -1, x = 0, vx = 0, want = 0, raf = 0, last = 0, hold: { id: number; at: number; from: number } | null = null;
    const draw = () => {
      let left = x - w.reduce((n, d) => n + d, 0) / 2;
      GLYPHS.forEach((g, i) => {
        letters[i].style.transform = `translate(${left}px,0)`;
        if (Math.abs(w[i] - shown[i]) > 0.02) { shown[i] = w[i]; letters[i].setAttribute("d", wide(g, w[i])); }
        left += w[i];
      });
    };
    const frame = (t: number) => {
      const dt = Math.min(0.032, (t - last) / 1000 || 0.016); last = t; let busy = !!hold;
      w.forEach((d, i) => { const goal = i === on ? WIDER : 0; v[i] += ((goal - d) * 210 - v[i] * 19) * dt; w[i] += v[i] * dt; if (Math.abs(v[i]) + Math.abs(goal - w[i]) > 0.05) busy = true; });
      const pull = hold ? 900 : 150, drag = hold ? 60 : 17; vx += ((want - x) * pull - vx * drag) * dt; x += vx * dt; if (Math.abs(vx) + Math.abs(want - x) > 0.05) busy = true;
      draw(); raf = busy ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => { if (calm()) { w.forEach((_, i) => { w[i] = i === on ? WIDER : 0; }); x = want; draw(); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const units = (e: PointerEvent) => { const b = el.getBoundingClientRect(); return ((e.clientX - b.left) / b.width) * 180 + 121; };
    const point = (e: PointerEvent) => { const u = units(e) - want; on = GLYPHS.findIndex((g, i) => u >= (i ? (GLYPHS[i - 1].to + g.from) / 2 : 90) && u < (i < 3 ? (g.to + GLYPHS[i + 1].from) / 2 : 330)); };
    const down = (e: PointerEvent) => { if (e.button) return; e.stopPropagation(); point(e); hold = { id: e.pointerId, at: units(e), from: want }; el.setPointerCapture(e.pointerId); el.dataset.held = ""; wake(); };
    const move = (e: PointerEvent) => { if (hold) { const far = hold.from + units(e) - hold.at; want = Math.sign(far) * 70 * (1 - Math.exp(-Math.abs(far) / 70)); } else if (e.pointerType === "mouse") point(e); wake(); };
    const up = () => { hold = null; want = 0; delete el.dataset.held; wake(); };
    const leave = (e: PointerEvent) => { if (!hold && e.pointerType === "mouse") { on = -1; wake(); } };
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("pointerleave", leave);
    return () => { cancelAnimationFrame(raf); el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); el.removeEventListener("pointerleave", leave); };
  }, []);

  return (
    <svg ref={svg} viewBox="121 29 180 68" aria-hidden className={`cursor-grab touch-pan-y overflow-visible select-none data-held:cursor-grabbing ${className}`}>
      <defs><linearGradient id="haze" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="30" y2="97"><stop stopColor="#f6dcd2" /><stop offset=".45" stopColor="#e3b3b8" /><stop offset="1" stopColor="#8f5590" /></linearGradient></defs>
      <rect x={90} y={25} width={242} height={76} fill="transparent" />
      {GLYPHS.map((g, i) => <path key={i} fill="url(#haze)" d={g.d} />)}
    </svg>
  );
}
