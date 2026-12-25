"use client";
import { useRef, useState } from "react";
import type { App } from "@/content/types";
import { Logo } from "./logo";

const FACTS: [string, (a: App) => string][] = [["Price", a => a.price], ["macOS", a => a.macos], ["Chips", a => a.chips], ["Setup", a => a.setup], ["System Integrity Protection", a => a.sip]];

function Card({ app, focused = false, children }: { app: App; focused?: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex h-full flex-col rounded-panel bg-white p-6 text-left sm:p-8 ${focused ? "shadow-[0_0_0_3px_var(--color-accent),0_24px_48px_-24px_rgb(24_34_56/0.28)]" : "shadow-panel"}`}>
      <h3 className="flex h-8 items-center font-display text-[30px] leading-none tracking-[-0.02em] text-ink">{focused ? <><Logo className="h-8 w-auto" /><span className="sr-only">Sash</span></> : app.name}</h3>
      <p className="mt-4 md:min-h-[2lh] text-[17px] leading-snug text-ink">{app.onOpen}</p>
      <dl className="mt-5 grid gap-2 border-t border-line pt-5 text-[15px] leading-snug">
        {FACTS.map(([name, of]) => <div key={name} className="grid grid-cols-[104px_1fr] gap-4 sm:grid-cols-[132px_1fr]"><dt className="text-quiet">{name}</dt><dd className="text-ink md:min-h-[2lh]">{of(app)}</dd></div>)}
      </dl>
      <div className="mt-5 rounded-control bg-tint p-4 text-[15.5px] leading-snug">{children}</div>
    </div>
  );
}

/** Sash beside one rival at a time. The rivals stand in a row, and the row slides to the one you pick. */
export function HeadToHead({ ours, rivals }: { ours: App; rivals: App[] }) {
  const [at, setAt] = useState(0), chips = useRef<(HTMLButtonElement | null)[]>([]), track = useRef<HTMLDivElement>(null), hold = useRef<{ id: number; x: number; dx: number; y: number; on: boolean } | null>(null);
  const pick = (i: number, focus = false) => { const n = (i + rivals.length) % rivals.length; setAt(n); if (focus) chips.current[n]?.focus(); };
  const key = (e: React.KeyboardEvent) => { const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (by) { e.preventDefault(); pick(at + by, true); } };

  const down = (e: React.PointerEvent) => { if (!e.button) hold.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, on: false }; };
  const move = (e: React.PointerEvent) => {
    const h = hold.current, t = track.current!; if (!h || h.id !== e.pointerId) return;
    h.dx = e.clientX - h.x;
    if (!h.on) { if (Math.abs(h.dx) < 8) return; h.on = true; t.setPointerCapture(h.id); t.style.transition = "none"; }
    const end = (at === 0 && h.dx > 0) || (at === rivals.length - 1 && h.dx < 0);
    t.style.transform = `translate3d(calc(${-at * 100}% - ${at * 24}px + ${end ? h.dx * 0.25 : h.dx}px),0,0)`;
  };
  const up = () => {
    const h = hold.current, t = track.current!; hold.current = null; if (!h?.on) return;
    t.style.transition = "";
    const to = Math.max(0, Math.min(rivals.length - 1, at + (Math.abs(h.dx) > 60 ? -Math.sign(h.dx) : 0)));
    t.style.transform = `translate3d(calc(${-to * 100}% - ${to * 24}px),0,0)`; setAt(to);
  };

  return (
    <>
      <div role="tablist" aria-label="Compare Sash with" onKeyDown={key} className="mt-9 flex flex-wrap justify-center gap-2">
        {rivals.map((a, i) => <button key={a.slug} ref={el => { chips.current[i] = el; }} type="button" role="tab" id={`vs-${a.slug}`} aria-selected={i === at} aria-controls="versus" tabIndex={i === at ? 0 : -1} onClick={() => pick(i)} className="chip">{a.name}</button>)}
      </div>
      <div id="versus" role="tabpanel" aria-labelledby={`vs-${rivals[at].slug}`} className="mt-8 grid gap-6 md:grid-cols-2">
        <Card app={ours} focused>
          <h4 className="font-semibold text-ink">When to choose Sash</h4>
          <div className="mt-1 grid">{rivals.map((a, i) => <p key={a.slug} aria-hidden={i !== at} className={`col-start-1 row-start-1 transition-[opacity,transform] duration-300 ease-out ${i === at ? "delay-100" : "translate-y-1 opacity-0"}`}>{a.versusSash}</p>)}</div>
        </Card>
        {/* The clip leaves room for shadows above and below. */}
        <div className="-m-10 overflow-hidden p-10 [clip-path:inset(0_36px)] max-sm:-mx-5 max-sm:px-5 max-sm:[clip-path:none]">
          <div ref={track} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ transform: `translate3d(calc(${-at * 100}% - ${at * 24}px),0,0)` }} className="flex h-full cursor-grab touch-pan-y gap-6 transition-transform duration-[560ms] ease-out select-none active:cursor-grabbing">
            {rivals.map((a, i) => <div key={a.slug} inert={i !== at} className={`w-full shrink-0 transition-opacity duration-300 ${i === at ? "" : "opacity-40"}`}><Card app={a}><h4 className="font-semibold text-ink">When to choose {a.name}</h4><p className="mt-1">{a.bestFor}</p></Card></div>)}
          </div>
        </div>
      </div>
    </>
  );
}
