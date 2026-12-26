"use client";
import { useEffect, useRef } from "react";
import { asset } from "@/lib/site";
import css from "./install.module.css";

const Hand = ({ className = "" }: { className?: string }) => <svg aria-hidden viewBox="0 0 24 24" width={26} height={26} className={`absolute drop-shadow-[0_3px_5px_rgb(16_19_26/.35)] ${className}`}><path d="M5 2.5v16.2l4.3-3.9 2.7 6.3 3-1.3-2.7-6.1h5.9z" fill="#10131a" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>;
const App = ({ size, className = "" }: { size: number; className?: string }) => <img src={asset("/brand/icon-512.png")} alt="" width={size} height={size} loading="lazy" className={className} />;
const Row = ({ title, text, children }: { title: string; text: string; children: React.ReactNode }) => (
  <span className="flex w-full items-center gap-3 rounded-[14px] bg-white p-3 pr-4 text-left shadow-[0_0_0_1px_rgb(16_19_26/.07),0_12px_26px_-14px_rgb(24_34_56/.4)]"><App size={40} /><span className="min-w-0 flex-1 leading-tight"><b className="block text-[14px] font-semibold text-ink">{title}</b><span className="block text-[12.5px] text-quiet">{text}</span></span>{children}</span>
);

const STEPS: { title: string; text: string; picture: React.ReactNode }[] = [
  { title: "Drop it in Applications", text: "Quit other window managers and turn off Stage Manager first.", picture: (
    <span className="relative flex items-center gap-[64px] [--go:136px]">
      <App size={72} className={`relative z-10 ${css.app}`} />
      <svg aria-hidden viewBox="0 0 40 12" className="absolute left-1/2 w-10 -translate-x-1/2 text-quiet" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 6h34M31 1.5 36.5 6 31 10.5" strokeDasharray="0" /></svg>
      <svg aria-hidden viewBox="0 0 72 72" width={72} height={72} className={css.folder}><path d="M6 20a7 7 0 0 1 7-7h13.5a7 7 0 0 1 5 2.1l3 3.1h24.5a7 7 0 0 1 7 7V53a7 7 0 0 1-7 7H13a7 7 0 0 1-7-7z" fill="#3f6fc4" /><path d="M6 27h60v26a7 7 0 0 1-7 7H13a7 7 0 0 1-7-7z" fill="#6c9be8" /><path d="m28 51 8-15 8 15M30.5 46.5h11" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" opacity=".9" /></svg>
      <Hand className={`top-[46px] left-[42px] z-20 ${css.grab}`} />
    </span>
  ) },
  { title: "Choose Open Anyway", text: "Sash is not notarised, so macOS asks once, in Privacy & Security.", picture: (
    <Row title="Sash was blocked" text="Privacy & Security"><span className="relative"><span className={`block rounded-[8px] bg-white px-2.5 py-1.5 text-[12.5px] font-medium whitespace-nowrap text-ink shadow-[0_0_0_1px_rgb(16_19_26/.16)] ${css.press}`}>Open Anyway</span><Hand className={`top-3 left-9 ${css.push}`} /></span></Row>
  ) },
  { title: "Turn on Accessibility", text: "Any app that moves windows needs it. Then Sash starts by itself.", picture: (
    <Row title="Sash" text="Accessibility"><span className="relative"><span className={`block h-7 w-[50px] rounded-full bg-[#cdd3dc] p-[3px] ${css.track}`}><i className={`block size-[22px] rounded-full bg-white shadow-[0_2px_5px_rgb(16_19_26/.3)] ${css.knob}`} /></span><Hand className={`top-3 left-6 ${css.flip}`} /></span></Row>
  ) },
];

/** Shows each step being done, one after the other. */
export function Install() {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => { const el = list.current!, seen = new IntersectionObserver(([e]) => el.toggleAttribute("data-play", e.isIntersecting), { threshold: 0.2 }); seen.observe(el); return () => seen.disconnect(); }, []);
  return (
    <ol ref={list} className={`relative mt-12 grid gap-6 md:grid-cols-3 ${css.steps}`}>
      {STEPS.map(s => (
        <li key={s.title} className="overflow-hidden rounded-panel bg-white pb-7 shadow-panel">
          <div aria-hidden className="m-2 grid h-[196px] place-items-center rounded-[17px] bg-[linear-gradient(#dbe6f7,#eef3fb)] px-5">{s.picture}</div>
          <h3 className="heading mt-5 px-6">{s.title}</h3><p className="mx-auto mt-1.5 max-w-[32ch] px-4 text-[16px] leading-normal text-balance">{s.text}</p>
        </li>
      ))}
      <li aria-hidden role="presentation" className={`pointer-events-none absolute inset-y-0 left-0 w-[calc((100%-48px)/3)] rounded-panel shadow-[inset_0_0_0_3px_var(--color-accent)] max-md:hidden ${css.ring}`} />
    </ol>
  );
}
