"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DOCS } from "@/lib/site";
import { Clouds } from "./cabin";
import { UNCOUNTED } from "./count";
import { Glyph, type GlyphName } from "./glyph";
import { Logo } from "./logo";

interface Row { name: string; count: number }
interface Totals { visitors: number; visits: number; views: number; download: number; github: number; feedback: number }
interface Point { at: string; visitors?: number; views: number; download?: number }
interface Data {
  days: number; zone: string; live: number; now: Totals; before: Totals; line: Point[];
  github: { stars: number; versions: { name: string; downloads: number }[] } | null;
  lists: Record<"page" | "source" | "country" | "browser" | "system" | "device", Row[]>;
}
type Metric = "visitors" | "views" | "download";

const RANGES = [[1, "Today"], [7, "7 days"], [30, "30 days"], [90, "90 days"]] as const;
const METRICS: { id: Metric; name: string; glyph: GlyphName; one: string; many: string }[] = [
  { id: "visitors", name: "Visitors", glyph: "people", one: "visitor", many: "visitors" },
  { id: "views", name: "Pages opened", glyph: "window", one: "page opened", many: "pages opened" },
  { id: "download", name: "Download pressed", glyph: "download", one: "press", many: "presses" },
];
const number = new Intl.NumberFormat("en-GB"), short = new Intl.NumberFormat("en-GB", { notation: "compact", maximumFractionDigits: 1 });
const say = (n: number) => (n < 100_000 ? number.format(n) : short.format(n));
const day = (at: string, long = false) => (at.includes(":") ? at : new Date(`${at}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(long && { weekday: "long" }), timeZone: "UTC" }));
const lands = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
const country = (c: string) => { try { return c === "??" ? "Unknown" : lands?.of(c) ?? c; } catch { return c; } };

/** Everything about visits to the website, for the people who make Sash. */
export function Stats() {
  const [days, setDays] = useState<number>(7), [data, setData] = useState<Data | null>(null), [gate, setGate] = useState<"" | "password" | "setup">(""), [trouble, setTrouble] = useState("");
  const asked = useRef(0);

  const load = useCallback(async (d: number) => {
    const mine = ++asked.current;
    try {
      const r = await fetch(`/api/stats?days=${d}`, { cache: "no-store" }), body = await r.json();
      if (mine !== asked.current) return;
      if (r.status === 401) { setGate("password"); return; }
      if (body.setup) { setGate("setup"); return; }
      if (!r.ok) throw new Error(body.error);
      try { localStorage.setItem(UNCOUNTED, "1"); } catch { /* Then this browser is counted too. */ }
      setData(body); setGate(""); setTrouble("");
    } catch (e) { if (mine === asked.current) setTrouble(e instanceof TypeError ? "You are offline, so these numbers may be old." : (e as Error).message || "Something went wrong. Trying again soon."); }
  }, []);

  useEffect(() => {
    void load(days);
    const again = () => { if (!document.hidden) void load(days); }, timer = setInterval(again, 30_000);
    document.addEventListener("visibilitychange", again);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", again); };
  }, [days, load]);

  const leave = async () => { await fetch("/api/stats", { method: "POST", body: JSON.stringify({ password: "" }) }); setData(null); setGate("password"); };

  return (
    <>
      <header className="relative isolate overflow-hidden bg-linear-to-b from-[#2140a0] via-[#4a7ad3] to-[#9cc2f0] text-white">
        <Clouds scene="day" art="mid" className="-bottom-[96px] -z-10 h-[190px]" />
        <div className={`mx-auto w-[min(1160px,100%-32px)] ${gate ? "min-h-[270px]" : "min-h-[218px] max-md:min-h-[262px]"}`}>
          <div className="flex h-[74px] items-center justify-between gap-4">
            <Link href="/" aria-label="Sash, home" className="rounded-md focus-visible:outline-white"><Logo className="h-8 w-auto" /></Link>
            {data && !gate && <button type="button" onClick={() => void leave()} className="rounded-full px-4 py-2 text-[15px] font-medium transition-colors hover:bg-white/14 focus-visible:outline-white">Sign out</button>}
          </div>
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pt-2 max-md:justify-center max-md:text-center">
            <h1 className="font-display text-[clamp(38px,5vw,58px)] leading-none tracking-[-0.03em] text-white">How Sash is <em>doing</em></h1>
            {data && !gate && <p role="status" className="flex items-center gap-2.5 rounded-full bg-[#1c3a94]/70 py-2 pr-4 pl-3.5 text-[15px] font-medium"><i className={`size-2.5 rounded-full bg-[#ffb52e] ${data.live ? "twinkle" : "opacity-50"}`} />{data.live ? `${say(data.live)} here now` : "Nobody here right now"}</p>}
          </div>
        </div>
      </header>
      <div className="mx-auto w-[min(1160px,100%-32px)] pb-20">
        {gate === "password" ? <Password done={() => { setGate(""); void load(days); }} /> : gate === "setup" ? <Setup /> : data ? <Board data={data} days={days} pick={setDays} trouble={trouble} /> : <p role="status" className="py-24 text-center text-quiet">{trouble || "Counting"}</p>}
      </div>
    </>
  );
}

const CARD = "rounded-panel bg-white shadow-[0_0_0_1px_rgb(16_19_26/.07),0_18px_36px_-26px_rgb(24_34_56/.45)]";

function Password({ done }: { done: () => void }) {
  const [trouble, setTrouble] = useState(""), [busy, setBusy] = useState(false);
  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setTrouble("");
    const password = String(new FormData(e.currentTarget).get("password"));
    try { const r = await fetch("/api/stats", { method: "POST", body: JSON.stringify({ password }) }); if (r.ok) return done(); setTrouble((await r.json()).error); } catch { setTrouble("That did not get through. Try again."); }
    setBusy(false);
  };
  return (
    <form onSubmit={e => void send(e)} className={`${CARD} relative mx-auto -mt-16 grid max-w-[420px] gap-3 p-6`}>
      <label className="grid gap-2 font-medium text-ink">Password<input name="password" type="password" required autoFocus autoComplete="current-password" className="h-[48px] w-full rounded-control bg-white px-4 text-[16px] shadow-[0_0_0_1px_rgb(16_19_26/.14)] outline-none focus:shadow-[0_0_0_2px_var(--color-deep)]" /></label>
      <button type="submit" disabled={busy} className="btn-primary h-[48px] disabled:opacity-50">Show the stats</button>
      <p role="alert" className="min-h-6 text-center text-[15px] text-deep">{trouble}</p>
    </form>
  );
}

const Setup = () => (
  <div className={`${CARD} relative mx-auto -mt-16 max-w-[600px] p-7`}>
    <h2 className="heading">Two things to set up in Vercel</h2>
    <ol className="mt-3 list-decimal space-y-2 pl-5 marker:text-quiet">
      <li>In your project, open <b className="font-medium text-ink">Storage</b>, create an <b className="font-medium text-ink">Upstash for Redis</b> database and connect it. The free plan is enough.</li>
      <li>Under <b className="font-medium text-ink">Settings, Environment Variables</b>, add <code className="rounded-key bg-tint px-1.5 py-0.5 font-mono text-[.86em] text-ink">STATS_PASSWORD</code> with a password you choose.</li>
    </ol>
    <p className="mt-4">Then deploy once more. Counting starts right away. <a href={`${DOCS}/stats.md`} className="link">More about this</a></p>
  </div>
);

function Board({ data, days, pick, trouble }: { data: Data; days: number; pick: (d: number) => void; trouble: string }) {
  const [metric, setMetric] = useState<Metric>("visitors"), stale = data.days !== days, m = METRICS.find(x => x.id === metric)!;
  // A day has no hour by hour count of visitors, only of pages.
  const shown = data.days === 1 ? METRICS[1] : m, downloads = data.github?.versions.reduce((n, v) => n + v.downloads, 0);
  return (
    <div className={`transition-opacity duration-200 ${stale ? "opacity-55" : ""}`}>
      <div className="relative -mt-14 flex items-center gap-2 max-md:justify-center max-md:gap-1.5">
        {RANGES.map(([d, name]) => <button key={d} type="button" aria-pressed={d === days} onClick={() => pick(d)} className="chip max-md:px-3 max-md:text-[14px]">{name}</button>)}
      </div>
      {trouble && <p role="alert" className="mt-4 flex items-center gap-2 text-[15px] text-deep"><Glyph name="notice" size={19} />{trouble}</p>}

      <section aria-label="Totals" className={`${CARD} mt-4 overflow-hidden`}>
        <div className="grid grid-cols-3 divide-x divide-line border-b border-line">
          {METRICS.map(x => (
            <button key={x.id} type="button" aria-pressed={shown.id === x.id} disabled={data.days === 1} onClick={() => setMetric(x.id)} className="group relative px-6 py-5 text-left transition-colors enabled:hover:bg-panel max-md:px-3 max-md:py-4">
              <span className="flex items-center gap-2 text-[15px] font-medium text-quiet group-aria-pressed:text-ink max-md:text-[13px]"><Glyph name={x.glyph} size={18} className="max-md:hidden" />{x.name}</span>
              <span className="mt-1 flex flex-wrap items-baseline gap-x-3"><b className="font-display text-[clamp(32px,4.4vw,52px)] leading-none font-normal tracking-[-0.03em] text-ink">{say(data.now[x.id])}</b><Change now={data.now[x.id]} was={data.before[x.id]} days={data.days} /></span>
              <i className="absolute inset-x-0 bottom-0 h-[3px] bg-accent opacity-0 transition-opacity group-aria-pressed:opacity-100" />
            </button>
          ))}
        </div>
        <Bars points={data.line} metric={shown} />
      </section>

      <dl className="mt-4 grid grid-cols-4 gap-4 max-md:grid-cols-2">
        <Fact glyph="file" name="Downloads on GitHub" value={downloads === undefined ? "No answer" : say(downloads)} />
        <Fact glyph="github" name="Stars" value={data.github ? say(data.github.stars) : "No answer"} />
        <Fact glyph="slide" name="Visitors who press Download" value={data.now.visitors ? `${Math.min(100, Math.round((data.now.download / data.now.visitors) * 100))}%` : "0%"} />
        <Fact glyph="layouts" name="Pages each visit" value={data.now.visits ? (data.now.views / data.now.visits).toFixed(1) : "0"} />
      </dl>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <List tabs={[["Where they come from", data.lists.source]]} empty="Nobody has come by yet." />
        <List tabs={[["Pages", data.lists.page.map(r => ({ ...r, name: r.name === "/" ? "Home" : r.name }))]]} empty="No page has been opened yet." />
        <List tabs={[["Countries", data.lists.country.map(r => ({ ...r, name: country(r.name) }))]]} empty="No visits yet." />
        <List tabs={[["Browsers", data.lists.browser], ["Systems", data.lists.system], ["Devices", data.lists.device]]} empty="No visits yet." />
        <List tabs={[["Downloads of each version", (data.github?.versions ?? []).map(v => ({ name: `Sash ${v.name}`, count: v.downloads }))]]} empty="GitHub did not answer. Trying again soon." />
        <List tabs={[["Buttons pressed", [{ name: "Download", count: data.now.download }, { name: "GitHub", count: data.now.github }, { name: "Feedback", count: data.now.feedback }].filter(r => r.count).sort((a, b) => b.count - a.count)]]} empty="Nobody has pressed a button yet." />
      </div>
      <p className="mt-8 text-center text-[15px] text-quiet">Days follow {data.zone} time. This browser is not counted. Downloads on GitHub include updates that Sash fetched by itself.</p>
    </div>
  );
}

const Fact = ({ glyph, name, value }: { glyph: GlyphName; name: string; value: string }) => (
  <div className={`${CARD} flex flex-col px-5 py-4`}><dt className="flex items-center gap-2 text-[14px] leading-snug text-quiet"><Glyph name={glyph} size={17} />{name}</dt><dd className="mt-auto pt-1.5 text-[24px] leading-tight font-semibold tracking-[-0.02em] text-ink">{value}</dd></div>
);

function Change({ now, was, days }: { now: number; was: number; days: number }) {
  if (!was) return null;
  const p = Math.round(((now - was) / was) * 100), word = p > 0 ? "up" : p < 0 ? "down" : "same";
  return <span title={`${say(was)} in the ${days === 1 ? "day" : `${days} days`} before`} className="inline-flex items-center gap-1 text-[14px] font-medium text-body">{p !== 0 && <Glyph plain name={p > 0 ? "rise" : "fall"} size={13} weight={2.4} />}<span className="sr-only">{word} </span>{p === 0 ? "Same as before" : `${say(Math.abs(p))}%`}</span>;
}

/** One bar for each day, or each hour of today. Point at one, or move with the arrow keys, to read it. */
function Bars({ points, metric }: { points: Point[]; metric: (typeof METRICS)[number] }) {
  const [at, setAt] = useState<number | null>(null), box = useRef<HTMLDivElement>(null), values = points.map(p => p[metric.id] ?? 0);
  const top = useMemo(() => { const most = Math.max(4, ...values), step = 10 ** Math.floor(Math.log10(most)); return [1, 2, 4, 5, 8, 10].map(k => k * step).find(n => n >= most && n % 2 === 0) ?? most * 2; }, [values]);
  const every = Math.ceil(points.length / 7), gap = points.length > 40 ? "gap-px md:gap-[2px]" : "gap-[2px] md:gap-1.5", quiet = values.every(v => !v);
  const find = (x: number) => { const b = box.current!.getBoundingClientRect(); setAt(Math.min(points.length - 1, Math.max(0, Math.floor(((x - b.left) / b.width) * points.length)))); };
  const text = (i: number) => `${say(values[i])} ${values[i] === 1 ? metric.one : metric.many}`;
  return (
    <div className="px-6 pt-7 pb-5 max-md:px-3">
      <div className="relative h-[240px] pl-11">
        {[1, 0.5, 0].map(k => <div key={k} className="absolute right-0 left-0 flex translate-y-1/2 items-center" style={{ bottom: `${k * 100}%` }}><span className="w-11 -translate-y-px pr-3 text-right text-[13px] leading-none text-quiet tabular-nums">{say(top * k)}</span><i className="h-px flex-1 bg-line" /></div>)}
        <div ref={box} role="group" tabIndex={0} aria-label={`${metric.name}, ${points.length} bars. Use the arrow keys to read them.`} onPointerMove={e => find(e.clientX)} onPointerDown={e => find(e.clientX)} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
          onKeyDown={e => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { e.preventDefault(); setAt(v => Math.min(points.length - 1, Math.max(0, v === null ? points.length - 1 : v + d))); } }}
          className={`relative flex h-full touch-pan-y items-end ${gap}`}>
          {values.map((v, i) => <span key={points[i].at} className="flex h-full min-w-0 flex-1 items-end justify-center"><i className={`block w-full max-w-[56px] origin-bottom rounded-t-[4px] transition-[height,background-color] duration-500 ease-out ${at === i ? "bg-[#2a4ea6]" : "bg-[#4668b8]"} ${at !== null && at !== i ? "opacity-55" : ""}`} style={{ height: v ? `max(3px, ${(v / top) * 100}%)` : 0 }} /></span>)}
          {quiet && <p className="absolute inset-0 grid place-items-center text-quiet">Nothing here yet. It fills up as people visit.</p>}
          {at !== null && (
            <div role="status" className="pointer-events-none absolute -top-3 z-10 rounded-[11px] bg-ink px-3 py-2 text-[14px] leading-snug whitespace-nowrap text-white shadow-bar" style={{ left: `${((at + 0.5) / points.length) * 100}%`, translate: `${at / points.length > 0.8 ? "-100%" : at / points.length < 0.2 ? "0" : "-50%"} 0` }}>
              <b className="block font-semibold">{text(at)}</b><span className="text-white/75">{points[at].at.includes(":") ? `From ${points[at].at}` : day(points[at].at, true)}</span>
            </div>
          )}
        </div>
      </div>
      <div aria-hidden className={`mt-2.5 flex pl-11 text-[13px] text-quiet ${gap}`}>{points.map((p, i) => <span key={p.at} className="relative h-5 min-w-0 flex-1">{(points.length - 1 - i) % every === 0 && <span className={`absolute whitespace-nowrap ${i === points.length - 1 && points.length > 12 ? "right-0" : "left-1/2 -translate-x-1/2"} ${((points.length - 1 - i) / every) % 2 ? "max-md:hidden" : ""}`}>{day(p.at)}</span>}</span>)}</div>
      <table className="sr-only"><caption>{metric.name}</caption><tbody>{points.map((p, i) => <tr key={p.at}><th scope="row">{day(p.at, true)}</th><td>{values[i]}</td></tr>)}</tbody></table>
    </div>
  );
}

function List({ tabs, empty }: { tabs: [string, Row[]][]; empty: string }) {
  const [tab, setTab] = useState(0), [all, setAll] = useState(false), rows = tabs[tab][1], most = Math.max(1, ...rows.map(r => r.count)), total = rows.reduce((n, r) => n + r.count, 0), shown = all ? rows : rows.slice(0, 7);
  return (
    <section aria-label={tabs[tab][0]} className={`${CARD} p-5`}>
      <h2 className="flex min-h-8 items-center gap-1 text-[16px] font-semibold text-ink">{tabs.length === 1 ? tabs[0][0] : tabs.map(([name], i) => <button key={name} type="button" aria-pressed={i === tab} onClick={() => setTab(i)} className="rounded-full px-3 py-1 font-medium text-quiet transition-colors first:-ml-3 hover:text-ink aria-pressed:bg-tint aria-pressed:text-ink">{name}</button>)}</h2>
      {rows.length === 0 ? <p className="py-8 text-center text-[15px] text-quiet">{empty}</p> : (
        <ul className="mt-2.5 grid gap-1">{shown.map(r => (
          <li key={r.name} className="relative flex h-9 items-center justify-between gap-4 px-3 text-[15px]">
            <i className="absolute inset-y-0 left-0 rounded-[8px] bg-[#e4ebf8] transition-[width] duration-500 ease-out" style={{ width: `${(r.count / most) * 100}%` }} />
            <span className="relative truncate text-ink">{r.name}</span>
            <span className="relative shrink-0 text-ink tabular-nums">{say(r.count)}<span className="ml-2.5 inline-block w-9 text-right text-quiet">{Math.round((r.count / total) * 100)}%</span></span>
          </li>
        ))}</ul>
      )}
      {rows.length > 7 && <button type="button" onClick={() => setAll(v => !v)} className="mt-3 text-[15px] font-medium text-deep hover:underline">{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
    </section>
  );
}
