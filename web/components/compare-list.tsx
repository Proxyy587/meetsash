"use client";
import { ArrowDownIcon, ArrowUpIcon, CaretDownIcon } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import type { App } from "@/content/types";
import { date } from "@/lib/date";

const KINDS = [["all", "All"], ["scrolling", "Scrolling"], ["tiling", "Tiling"], ["snapping", "Snapping"]] as const;
type Sort = "name" | "price" | "stars" | "date";
const SORTS: [Sort, string][] = [["name", "Name"], ["price", "Price"], ["stars", "GitHub stars"], ["date", "Latest release"]];

const cost = (a: App) => a.free ? 0 : Number(/\d+(\.\d+)?/.exec(a.price)?.[0] ?? 0);
const host = (u: string) => { const { hostname, pathname } = new URL(u); return hostname.replace(/^www\./, "") + (pathname.length > 1 ? pathname.replace(/\/$/, "") : ""); };
const chip = "h-10 rounded-control px-4 text-[15px] font-medium transition-colors duration-200";
const columns = "lg:grid-cols-[1.2fr_2fr_1.3fr_1.2fr_20px]";

const facts = (a: App) => ([
  ["System Integrity Protection", a.sip], ["Spaces", a.spaces], ["Setup", a.setup], ["macOS", a.macos], ["Chips", a.chips], ["Licence", a.openSource ? `${a.license}, open source` : a.license],
  ["Latest release", a.release && `${a.release}${a.releaseDate ? `, ${date(a.releaseDate)}` : ""}`], ["GitHub stars", a.stars ? a.stars.toLocaleString("en-GB") : undefined],
] as [string, string | undefined][]).filter(([, v]) => v);

export function CompareList({ apps }: { apps: App[] }) {
  const [kind, setKind] = useState<string>("all"), [free, setFree] = useState(false), [sort, setSort] = useState<Sort | "">(""), [down, setDown] = useState(false);

  const list = useMemo(() => {
    const some = apps.filter(a => (kind === "all" || a.model.includes(kind)) && (!free || a.free));
    if (!sort) return some;
    const by = { name: (a: App, b: App) => a.name.localeCompare(b.name), price: (a: App, b: App) => cost(a) - cost(b), stars: (a: App, b: App) => (a.stars ?? 0) - (b.stars ?? 0), date: (a: App, b: App) => (a.releaseDate ?? "").localeCompare(b.releaseDate ?? "") }[sort];
    const known = { name: () => true, price: () => true, stars: (a: App) => a.stars !== undefined, date: (a: App) => !!a.releaseDate }[sort];
    // Apps without the fact stay at the end, whichever way you sort.
    return [...some.filter(known).sort((a, b) => (down ? -by(a, b) : by(a, b)) || a.name.localeCompare(b.name)), ...some.filter(a => !known(a))];
  }, [apps, kind, free, sort, down]);
  const choose = (s: Sort | "") => { setSort(s); setDown(s === "stars" || s === "date"); };

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div role="group" aria-label="Kind of window manager" className="flex flex-wrap gap-1.5">
          {KINDS.map(([id, name]) => <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)} className={`${chip} max-sm:px-3 ${kind === id ? "bg-ink text-white" : "bg-tint text-ink hover:bg-[#dde3ea]"}`}>{name}</button>)}
        </div>
        <label className="flex h-10 cursor-pointer items-center gap-2 text-[15px] font-medium text-ink"><input type="checkbox" checked={free} onChange={e => setFree(e.target.checked)} className="size-4.5 accent-deep" />Free only</label>
        <div className="flex items-center gap-1.5 md:ml-auto">
          <label htmlFor="sort" className="mr-1 text-[15px]">Sort by</label>
          <span className="relative">
            <select id="sort" value={sort} onChange={e => choose(e.target.value as Sort | "")} className={`${chip} appearance-none bg-tint pr-9 text-ink`}><option value="">Our order</option>{SORTS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
            <CaretDownIcon aria-hidden weight="bold" size={13} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-ink" />
          </span>
          <button type="button" disabled={!sort} onClick={() => setDown(!down)} aria-label={down ? "Sorted high to low. Switch to low to high" : "Sorted low to high. Switch to high to low"} className="grid size-10 place-items-center rounded-control bg-tint text-ink transition-opacity disabled:opacity-40">{down ? <ArrowDownIcon weight="bold" /> : <ArrowUpIcon weight="bold" />}</button>
        </div>
      </div>
      <p role="status" className="sr-only">{list.length} apps</p>

      <div aria-hidden className={`mt-10 hidden gap-x-6 px-5 pb-2 text-[14px] font-medium text-quiet lg:grid ${columns}`}><span>App</span><span>When you open a window</span><span>Price</span><span>macOS</span></div>
      <ul className="mt-6 grid lg:mt-0">
        {list.map(a => (
          <li key={a.slug} className={a.ours ? "rounded-control bg-tint" : "border-b border-line"}>
            <details className="fold group">
              <summary className={`grid list-none grid-cols-[1fr_20px] gap-x-6 gap-y-1 px-4 py-5 text-[15.5px] leading-snug lg:px-5 ${columns}`}>
                <span><b className="block text-[18px] leading-tight font-semibold tracking-[-0.015em] text-ink">{a.name}</b><span className="text-quiet first-letter:uppercase inline-block">{a.model}</span></span>
                <span className="max-lg:order-2 max-lg:col-span-2 max-lg:mt-1 max-lg:text-ink">{a.onOpen}</span>
                <span className="max-lg:order-3 max-lg:col-span-2">{a.price}</span>
                <span className="max-lg:hidden">{a.macos}</span>
                <CaretDownIcon aria-hidden weight="bold" size={16} className="mt-1 text-quiet transition-transform duration-300 group-open:rotate-180 max-lg:order-1" />
              </summary>
              <div className="grid gap-x-12 gap-y-6 px-4 pt-1 pb-8 text-[15.5px] lg:grid-cols-[5fr_7fr] lg:px-5">
                <div className="grid min-w-0 content-start gap-5">
                  <p><b className="block font-semibold text-ink">Best for</b>{a.bestFor}</p>
                  <p><b className="block font-semibold text-ink">{a.ours ? "Worth knowing" : "Why pick Sash instead"}</b>{a.versusSash}</p>
                  <div className="min-w-0"><p className="text-[14px] text-quiet">Sources</p><ul className="mt-1 grid gap-0.5 text-[14.5px]">{a.sources.map(s => <li key={s} className="truncate"><a href={s} className="link">{host(s)}</a></li>)}</ul></div>
                </div>
                <div className="min-w-0">
                  <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">{facts(a).map(([k, v]) => <div key={k}><dt className="text-[14px] text-quiet">{k}</dt><dd className="text-ink">{v}</dd></div>)}</dl>
                </div>
              </div>
            </details>
          </li>
        ))}
      </ul>
      {!list.length && <p className="py-14 text-center text-ink">No app fits both filters. <button type="button" className="link" onClick={() => { setKind("all"); setFree(false); }}>Show them all</button></p>}
    </>
  );
}
