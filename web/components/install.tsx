"use client";
import { useEffect, useRef } from "react";
import { ride } from "@/lib/ride";
import { asset } from "@/lib/site";
import { Glyph } from "./glyph";

const App = ({ size, className = "" }: { size: number; className?: string }) => <img src={asset("/brand/icon-512.png")} alt="" width={size} height={size} loading="lazy" draggable={false} className={className} />;
const CARD = "absolute w-[312px] -translate-x-1/2 rounded-[16px] border-[2.6px] border-[#2a2140] bg-white text-left shadow-[0_22px_34px_-18px_rgb(24_30_90/.6)]";
const STEPS = [
  { title: "Drop it in Applications", text: "Quit other window managers and turn off Stage Manager first." },
  { title: "Choose Open Anyway", text: "Sash is not notarised, so macOS asks once, in Privacy & Security." },
  { title: "Turn on Accessibility", text: "Any app that moves windows needs it. Then Sash starts by itself." },
];

/** The three steps as a ride. Do them with the pointer, or watch: each one lets the row of cabins climb a stop, and after the last it runs. */
export function Install() {
  const root = useRef<HTMLDivElement>(null), list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = root.current!, one = <T extends Element>(q: string) => el.querySelector<T>(q)!, all = (q: string) => [...el.querySelectorAll<HTMLElement>(q)];
    return ride({ stage: el, world: one("[data-world]"), cable: one("[data-cable]"), cabins: all("[data-cabin]"), pylons: all("[data-pylon]"), pieces: all("[data-piece]"), clouds: one("[data-clouds]"), hand: one("[data-hand]"), list: list.current! });
  }, []);
  return (
    <div className="mx-auto mt-10 w-[min(1240px,100%-24px)] md:mt-12">
      <div ref={root} aria-hidden className="relative h-[clamp(430px,42vw,540px)] overflow-hidden rounded-[28px] bg-linear-to-b from-[#325bc2] via-[#6496e4] via-55% to-[#bcd6f3] select-none">
        <img src={asset("/scene/day-back.webp")} alt="" loading="lazy" draggable={false} className="pointer-events-none absolute right-[-4%] bottom-[-34%] w-[max(104%,900px)] max-w-none" />
        <div data-clouds="" className="pointer-events-none absolute bottom-[-24%] left-0 h-[56%] w-[calc(100%+1500px)] bg-[length:auto_100%] bg-repeat-x" style={{ backgroundImage: `url(${asset("/scene/day-mid.webp")})` }} />
        <div data-world="" className="absolute inset-y-0 left-0 will-change-transform">
          {[0, 1].map(i => <img key={i} data-pylon="" src={asset("/scene/pylon.webp")} alt="" loading="lazy" draggable={false} style={{ visibility: "hidden" }} className="pointer-events-none absolute top-0 left-0 max-w-none" />)}
          <svg data-cable="" className="pointer-events-none absolute top-0 left-0 h-full overflow-visible" fill="none"><path stroke="#2a2140" strokeWidth="4.2" /><path stroke="#8a92c0" strokeWidth="1.3" transform="translate(0 -.7)" /></svg>
          {[["a", 244], ["c", 212], ["d", 310], ["b", 374], ["f", 276], ["e", 460]].map(([k, w]) => <img key={k} data-cabin="" src={asset(`/scene/day-${k}.webp`)} alt="" width={w} height={270} loading="lazy" draggable={false} style={{ visibility: "hidden", transformOrigin: "0 0" }} className="pointer-events-none absolute top-0 left-0 h-[270px] max-w-none will-change-transform" />)}

          <div data-piece="" className={`${CARD} group/one flex items-center justify-between px-9 py-3.5`}>
            <span className="absolute left-10 size-[50px] rounded-[13px] border-[2.2px] border-dashed border-[#2a2140]/25" />
            <span data-app="" className="relative z-10 block cursor-grab touch-none active:cursor-grabbing group-data-done/one:pointer-events-none group-data-done/one:opacity-0"><App size={58} /></span>
            <svg viewBox="0 0 62 14" className="w-[62px] text-[#2a2140]" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M2 7h46" strokeDasharray=".1 7.6" /><path d="M53 1.8 59 7l-6 5.2" /></svg>
            <span data-folder="" className="relative block transition-transform duration-500 ease-spring group-data-done/one:scale-108">
              <svg viewBox="0 0 72 72" width={62} height={62}><path d="M6 20a7 7 0 0 1 7-7h13.5a7 7 0 0 1 5 2.1l3 3.1h24.5a7 7 0 0 1 7 7V53a7 7 0 0 1-7 7H13a7 7 0 0 1-7-7z" fill="#3f6fc4" stroke="#2a2140" strokeWidth="2.6" /><path d="M7.3 27h57.4v26a6 6 0 0 1-6 5.7H13.3a6 6 0 0 1-6-5.7z" fill="#6c9be8" /><path d="m28 51 8-15 8 15M30.5 46.5h11" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <Tick className="group-data-done/one:scale-100" />
            </span>
          </div>
          <Card title="Sash was blocked" text="Privacy & Security"><button type="button" tabIndex={-1} data-press="" className="relative rounded-[9px] border-[2.2px] border-[#2a2140] bg-white px-2.5 py-1.5 text-[13px] font-semibold whitespace-nowrap text-ink transition-[scale,background-color,color] duration-200 hover:bg-tint data-down:scale-92 data-down:bg-tint group-data-done/two:bg-ink group-data-done/two:text-white">Open Anyway</button></Card>
          <Card title="Sash" text="Accessibility"><button type="button" tabIndex={-1} data-press="" className="block h-8 w-[56px] rounded-full border-[2.2px] border-[#2a2140] bg-[#d3d9e4] p-[2px] transition-colors duration-300 group-data-done/two:bg-accent"><i className="block size-[23.6px] rounded-full border-[2.2px] border-[#2a2140] bg-white transition-transform duration-400 ease-spring group-data-done/two:translate-x-6" /></button></Card>
          <svg data-hand="" viewBox="0 0 24 24" width={30} height={30} className="pointer-events-none absolute -top-0.5 -left-1 z-20 opacity-0 drop-shadow-[0_3px_5px_rgb(16_19_26/.35)]"><path d="M5 2.5v16.2l4.3-3.9 2.7 6.3 3-1.3-2.7-6.1h5.9z" fill="#10131a" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
        </div>
        <div className="pointer-events-none absolute bottom-[-19%] left-0 h-[34%] w-full bg-[length:auto_100%] bg-repeat-x" style={{ backgroundImage: `url(${asset("/scene/day-front.webp")})` }} />
      </div>
      <ol ref={list} className="mt-7 grid gap-x-6 gap-y-6 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="group/step">
            <h3 className="heading flex items-center justify-center gap-2.5"><span aria-hidden className="grid size-7 place-items-center rounded-full border-[2.2px] border-ink text-[14px] transition-colors duration-300 group-data-done/step:border-accent group-data-done/step:bg-accent group-data-done/step:text-ink group-data-now/step:bg-ink group-data-now/step:text-white"><span className="group-data-done/step:hidden">{i + 1}</span><Glyph name="check" size={15} weight={3} className="hidden group-data-done/step:block" /></span>{s.title}</h3>
            <p className="mx-auto mt-1.5 max-w-[34ch] text-[16.5px] leading-normal text-balance">{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
const Card = ({ title, text, children }: { title: string; text: string; children: React.ReactNode }) => (
  <div data-piece="" className={`${CARD} group/two flex items-center gap-2.5 py-3.5 pr-3.5 pl-3 whitespace-nowrap`}><App size={42} /><span className="min-w-0 flex-1 leading-tight"><b className="block text-[14px] font-semibold text-ink">{title}</b><span className="mt-0.5 block text-[12.5px] text-quiet">{text}</span></span>{children}</div>
);
const Tick = ({ className }: { className: string }) => <span className={`absolute -right-1.5 -bottom-0.5 grid size-6 scale-0 place-items-center rounded-full border-[2.2px] border-[#2a2140] bg-accent text-ink transition-transform duration-400 ease-spring ${className}`}><Glyph name="check" size={13} weight={3.4} /></span>;
