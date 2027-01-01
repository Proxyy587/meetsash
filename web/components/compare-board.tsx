"use client";
import { useRef, useState } from "react";
import type { App } from "@/content/types";
import { date } from "@/lib/date";
import { Body, CABINS, Clouds, Hanger, Wire } from "./cabin";
import { CompareList } from "./compare-list";
import { Glyph } from "./glyph";

const KINDS = [["all", "All"], ["scrolling", "Scrolling"], ["tiling", "Tiling"], ["snapping", "Snapping"]] as const;
const LINES = [["scrolling", "Everyone keeps their width, and the row slides."], ["tiling", "Everyone shares the room, so more windows means less each."], ["snapping", "They stay where you drop them, on top of each other or not."]] as const;
/** How loosely the snapped cabins hang: tilt in degrees, and how much lower. */
const LOOSE = [[-3, 6], [4, 26], [-2, 0], [5, 20], [-4, 10]];
const first = (a: App) => a.model.split(" ")[0];
const tag = (a: App) => (a.free ? null : /\$[\d.]+/.exec(a.price)?.[0]);
const paint = (a: App, i: number) => a.ours ? { paint: "#f2452d", low: "#93233a", rider: "cat" as const } : CABINS[1 + (i % 5)];

/** Every app is a cabin on the line that works the way it does. Pick one and it hangs next to Sash, fact by fact. */
export function CompareBoard({ apps }: { apps: App[] }) {
  const [kind, setKind] = useState<string>("all"), [free, setFree] = useState(false), [slug, setSlug] = useState("aerospace"), duel = useRef<HTMLDivElement>(null);
  const fits = (a: App) => (kind === "all" || a.model.includes(kind)) && (!free || a.free), sash = apps.find(a => a.ours)!, others = apps.filter(a => !a.ours), other = others.find(a => a.slug === slug)!, at = others.indexOf(other);
  const pick = (a: App) => { setSlug(a.slug); if (duel.current!.getBoundingClientRect().top > innerHeight * 0.5) duel.current!.scrollIntoView({ block: "start" }); };

  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
        <div role="group" aria-label="Kind of window manager" className="flex flex-wrap justify-center gap-1.5">
          {KINDS.map(([id, name]) => <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)} className="chip max-sm:px-3.5">{name}</button>)}
        </div>
        <label className="flex h-10 cursor-pointer items-center gap-2 text-[15px] font-medium text-ink"><input type="checkbox" checked={free} onChange={e => setFree(e.target.checked)} className="size-4.5 accent-deep" />Free only</label>
      </div>

      <div className="relative left-1/2 mt-8 w-[min(1280px,100vw-24px)] -translate-x-1/2 overflow-hidden rounded-[28px] bg-linear-to-b from-[#15143c] via-[#4a3676] via-45% to-[#e58a76] py-4 lg:py-6">
        <Clouds art="back" className="-bottom-[50%] h-[175%] opacity-60 max-lg:hidden" style={{ backgroundSize: "100% auto", backgroundPosition: "50% 100%", backgroundRepeat: "no-repeat" }} />
        <Clouds art="mid" className="-bottom-[30%] h-[52%]" />
        {LINES.map(([line, says]) => {
          const list = apps.filter(a => first(a) === line), tight = line === "tiling", loose = line === "snapping", left = list.filter(fits).length;
          return (
            <section key={line} className="relative grid items-start lg:grid-cols-[218px_1fr]">
              <Wire className="top-[calc(100%-131px)] lg:top-[10px]" />
              <div className="relative z-10 px-5 pt-3 max-lg:pb-1 lg:pt-[30px] lg:pl-7">
                <span aria-hidden className="absolute top-[18px] left-[62px] hidden h-4 w-[92px] border-x-[3px] border-[#2a2140] lg:block" />
                <div className="rounded-[14px] border-[3px] border-[#2a2140] bg-[#fdf6e6] px-3.5 py-2.5 shadow-[0_14px_20px_-12px_rgb(10_8_40/.7)] max-lg:flex max-lg:flex-wrap max-lg:items-baseline max-lg:gap-x-3"><h2 className="font-display text-[23px] leading-tight tracking-[-0.02em] text-[#2a2140] capitalize">{line}</h2><p className="text-[13.5px] leading-[1.35] text-[#4a4360]">{says}</p></div>
              </div>
              <ul className={`relative flex h-[172px] pr-6 max-lg:h-[158px] max-lg:overflow-x-auto max-lg:pl-5 max-lg:[scrollbar-width:none] ${tight ? "gap-[3px]" : loose ? "gap-3 lg:justify-around" : "gap-2.5"}`}>
                {list.map((a, i) => {
                  const on = a.slug === slug, there = fits(a), [tilt, low] = loose ? LOOSE[i % 5] : [0, 0], price = tag(a);
                  const cabin = <span className="sway relative block origin-[50%_12px]" style={{ animationDelay: `${-((i * 1.7 + line.length) % 6)}s` }}><Hanger /><span className={`relative block rounded-[17px_17px_26px_26px] transition-shadow duration-200 ${on || a.ours ? "shadow-[0_0_0_4px_#fff]" : "group-hover:shadow-[0_0_0_4px_#ffc54d]"}`}><Body {...paint(a, i + line.length)} tall={86} name={a.slug === "macos-tiling" ? "macOS tiling" : a.name} /></span>{price && <span className="absolute right-2 -bottom-[17px] rotate-[7deg] rounded-[5px] border-2 border-[#2a2140] bg-[#ffe3a6] px-1.5 text-[12px] leading-[17px] font-bold text-[#2a2140]">{price}</span>}</span>;
                  const box = `group block h-fit shrink-0 pt-[2px] transition-[translate,opacity,rotate,flex-grow,width,margin] duration-[620ms] ease-spring ${tight ? "min-w-[112px] flex-1 basis-0" : loose ? "w-[134px]" : "w-[116px]"} ${there ? "" : `pointer-events-none translate-y-[150px] opacity-0 ${tight ? "min-w-0! grow-[.0001]! overflow-hidden" : loose ? "" : "-mr-2.5 w-0! overflow-hidden"}`}`;
                  const style = { rotate: `${tilt}deg`, marginTop: low / 2 };
                  return <li key={a.slug} className={box} style={style}>{a.ours ? <span title="This is ours">{cabin}</span> : <button type="button" tabIndex={there ? 0 : -1} aria-pressed={on} aria-label={`${a.name}, ${price ?? "free"}. Compare it with Sash`} onClick={() => pick(a)} className="block w-full rounded-[20px] text-left outline-offset-4 focus-visible:outline-white">{cabin}</button>}</li>;
                })}
                {!left && <li className="absolute top-14 left-6 text-[16px] font-medium text-white">Nobody on this line right now.</li>}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="mt-4 text-center text-[15px] text-quiet">Pick a cabin to compare it with Sash. A tag means it costs money.</p>

      <div ref={duel} className="scroll-mt-[92px] pt-14">
        <h2 className="title-section text-center">Sash, next to <em key={slug} className="arrive inline-block">{other.name}</em></h2>
        <div className="mt-5 flex items-center justify-center gap-1.5">
          <button type="button" aria-label="Previous app" onClick={() => setSlug(others[(at + others.length - 1) % others.length].slug)} className="chip w-10 px-0"><Glyph plain name="right" weight={2.4} size={16} className="rotate-180" /></button>
          <span className="relative">
            <select aria-label="Compare Sash with" value={slug} onChange={e => setSlug(e.target.value)} className="chip appearance-none pr-9">{others.map(a => <option key={a.slug} value={a.slug}>{a.name}</option>)}</select>
            <Glyph plain name="down" weight={2.4} size={13} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-ink" />
          </span>
          <button type="button" aria-label="Next app" onClick={() => setSlug(others[(at + 1) % others.length].slug)} className="chip w-10 px-0"><Glyph plain name="right" weight={2.4} size={16} /></button>
        </div>
        <Duel a={sash} b={other} />
      </div>

      <h2 className="title-section mt-24 text-center">Every fact, <em>in one list</em></h2>
      <CompareList apps={apps.filter(fits)} reset={() => { setKind("all"); setFree(false); }} />
    </>
  );
}

const facts = (a: App): [string, string][] => [
  ["When you open a window", a.onOpen], ["Price", a.price], ["Source code", a.openSource ? `Open, ${a.license}` : a.ours ? "Public to read" : "Not open"], ["macOS", a.macos], ["Chips", a.chips],
  ["System Integrity Protection", a.sip], ["Spaces", a.spaces], ["Setup", a.setup], ["Latest release", a.release ? `${a.release}${a.releaseDate ? `, ${date(a.releaseDate)}` : ""}` : "Not stated"], ["Best for", a.bestFor],
];

/** Two cabins on one cable. Their rows line up, so each fact can be read straight across. */
function Duel({ a, b }: { a: App; b: App }) {
  const rows = facts(a).length + 1;
  return (
    <div className="relative left-1/2 mt-6 w-screen -translate-x-1/2 overflow-x-clip pb-8">
      <Wire className="top-[10px]" />
      <div className="mx-auto grid w-[min(1000px,100%-24px)] grid-cols-2 gap-x-2.5 sm:gap-x-6" style={{ gridTemplateRows: `auto repeat(${rows}, auto)` }}>
        {[a, b].map((app, side) => (
          <article key={app.slug} aria-label={app.name} className={`grid grid-rows-subgrid ${side ? "arrive" : ""}`} style={{ gridRow: `span ${rows + 1}`, gridColumn: side + 1 }}>
            <Hanger className="scale-125" />
            <div className="relative grid grid-rows-subgrid overflow-hidden rounded-[22px_22px_34px_34px] border-[3.4px] border-[#2a2140] bg-[#fdf6e6] pb-4 shadow-[0_34px_44px_-30px_rgb(30_30_80/.6)]" style={{ gridRow: `span ${rows}` }}>
              <h3 className="flex items-center gap-3 border-b-[2.6px] border-[#2a2140]/70 px-3 py-2.5 text-[17px] leading-snug font-semibold text-white! shadow-[inset_0_3px_0_rgb(255_255_255/.3)] sm:px-5 sm:text-[19px]" style={{ background: app.ours ? "#cc3520" : "#3a56a3" }}><span aria-hidden className="flex shrink-0 gap-[5px] max-sm:hidden">{["#ff6259", "#ffc130", "#33cc4b"].map(c => <i key={c} className="size-[11px] rounded-full border-[1.8px] border-[#2a2140]" style={{ background: c }} />)}</span>{app.name}</h3>
              <dl className="contents">
                {facts(app).map(([k, v]) => <div key={k} className="border-b border-[#2a2140]/12 px-3 py-3 text-[15px] leading-[1.45] last:border-0 sm:px-5 sm:text-[16px]"><dt className="text-[13px] text-[#6a6480] sm:text-[14px]">{k}</dt><dd className="text-[#2a2140] [overflow-wrap:anywhere]">{v}</dd></div>)}
              </dl>
            </div>
          </article>
        ))}
      </div>
      <p key={b.slug} className="arrive mx-auto mt-9 max-w-[min(62ch,100%-40px)] text-center text-[17px] text-balance"><b className="font-semibold text-ink">Why pick Sash instead?</b> {b.versusSash}</p>
      <p className="mt-2 text-center text-[15px]"><a href={b.site} className="link">Visit {b.name}</a></p>
    </div>
  );
}
