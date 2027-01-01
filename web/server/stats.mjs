// Counts visits to the website and shows them at /stats, to whoever has the password. No cookies for visitors, and nothing
// that names one: an address is mixed with a secret, goes into a counter that cannot give it back, and is forgotten.
// Needs a Redis database (Upstash, from Vercel's Storage tab) and STATS_PASSWORD, see docs/stats.md.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const env = (...names) => names.map(n => process.env[n]).find(Boolean) ?? "";
const store = () => ({ url: env("KV_REST_API_URL", "UPSTASH_REDIS_REST_URL").replace(/\/$/, ""), token: env("KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_TOKEN") });
const KEEP = 60 * 60 * 24 * 400, MOST = 3000, COOKIE = "sash_stats", REPO = "Proxyy587/meetsash";
const EVENTS = ["download", "github", "feedback"];
/** The kinds of thing counted for each day. One letter each, before a |, in a single hash. */
const LISTS = { page: "p", source: "r", country: "c", browser: "b", system: "o", device: "s" };

/** Sends several commands in one go. */
async function redis(commands) {
  const { url, token } = store();
  const r = await fetch(`${url}/pipeline`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(commands), cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`The database answered ${r.status}`);
  return (await r.json()).map(a => { if (a.error) throw new Error(a.error); return a.result; });
}

const zone = () => { const z = process.env.STATS_TIMEZONE || "UTC"; try { new Intl.DateTimeFormat("en", { timeZone: z }); return z; } catch { return "UTC"; } };
/** The day and hour somewhere, as 2026-12-28 and 13. */
const clock = (t = Date.now()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zone(), year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(t).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: p.hour };
};
/** The last `n` days, oldest first. Counted on the calendar, so a clock change never skips or repeats one. */
const daysBack = n => { const [y, m, d] = clock().day.split("-").map(Number); return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1, d - (n - 1 - i))).toISOString().slice(0, 10)); };

const address = request => request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
const secret = words => createHmac("sha256", `${process.env.STATS_PASSWORD}`).update(words).digest("hex");
const same = (a, b) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
const ours = request => { const from = request.headers.get("origin"); return URL.canParse(from) && new URL(from).host === request.headers.get("host"); };

const ROBOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|scrapy|axios|node|facebookexternalhit|^whatsapp|embedly|quora|bytespider|gpt|claude|perplexity/i;

/** Browser, system and kind of device. Order matters: most browsers also claim to be Chrome or Safari. */
export function reader(ua) {
  const first = rows => rows.find(([, r]) => r.test(ua))?.[0] ?? "Other";
  const system = first([["iPhone", /iPhone/], ["iPad", /iPad/], ["Android", /Android/], ["Mac", /Macintosh|Mac OS X/], ["Windows", /Windows/], ["ChromeOS", /CrOS/], ["Linux", /Linux/]]);
  return {
    browser: first([["Edge", /Edg(e|A|iOS)?\//], ["Opera", /OPR\/|Opera/], ["Samsung Internet", /SamsungBrowser/], ["X", /Twitter/], ["LinkedIn", /LinkedInApp/], ["Instagram", /Instagram/], ["Firefox", /Firefox|FxiOS/], ["Chrome", /Chrome|CriOS/], ["Safari", /Safari|AppleWebKit/]]),
    system, device: system === "iPad" ? "Tablet" : /Mobi|iPhone/.test(ua) ? "Phone" : system === "Android" ? "Tablet" : "Computer",
  };
}

const KNOWN = [["X", /^(t\.co|(.+\.)?(twitter|x)\.com)$/], ["Product Hunt", /(^|\.)producthunt\.com$/], ["Google", /(^|\.)google\.[a-z.]+$/], ["GitHub", /(^|\.)github\.(com|io)$/], ["Reddit", /(^|\.)(reddit\.com|redd\.it)$/], ["Hacker News", /^news\.ycombinator\.com$/],
  ["YouTube", /(^|\.)(youtube\.com|youtu\.be)$/], ["LinkedIn", /(^|\.)(linkedin\.com|lnkd\.in)$/], ["Bing", /(^|\.)bing\.com$/], ["DuckDuckGo", /(^|\.)duckduckgo\.com$/], ["MacIndex", /(^|\.)macindex\.app$/], ["ChatGPT", /(^|\.)(chatgpt|openai)\.com$/], ["Discord", /(^|\.)discord(app)?\.com$/]];
/** Where someone came from: a tag in the link wins, then the page they were on. */
export function source(tag, page, host) {
  const t = String(tag ?? "").toLowerCase().replace(/[^a-z0-9 ._-]/g, "").slice(0, 40).trim();
  if (t) return KNOWN.find(([n]) => n.toLowerCase().replace(/\s/g, "") === t.replace(/[\s._-]/g, ""))?.[0] ?? (t === "twitter" ? "X" : t);
  if (!URL.canParse(page)) return "Direct";
  const h = new URL(page).hostname.toLowerCase().replace(/^www\./, "").slice(0, 60);
  if (!h || h === String(host).split(":")[0].replace(/^www\./, "")) return "";
  return KNOWN.find(([, r]) => r.test(h))?.[0] ?? h;
}

/** At most 60 from one address in a minute. Each running copy counts alone, so this slows a flood down but does not stop it. */
const recent = new Map();
const tooMany = who => {
  const now = Date.now(), r = recent.get(who);
  if (recent.size > 5000) recent.clear();
  if (!r || now - r.since > 60_000) { recent.set(who, { since: now, n: 1 }); return false; }
  return ++r.n > 60;
};

/** POST /api/hit: a page was opened, or a button pressed. Always answers 204, because a visitor cannot do anything about a problem. */
export async function hit(request) {
  const done = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  const ua = request.headers.get("user-agent") ?? "", who = address(request);
  if (!store().url || !process.env.STATS_PASSWORD || !ours(request) || !ua || ROBOT.test(ua) || tooMany(who)) return done();
  let b;
  try { const t = await request.text(); if (t.length > 2000) return done(); b = JSON.parse(t); } catch { return done(); }
  const { day, hour } = clock(), key = `sash:d:${day}`, people = `sash:v:${day}`, add = [], id = secret(`${who}|${ua}`).slice(0, 20);
  if (b?.t === "view") {
    if (typeof b.p !== "string" || !/^\/[a-z0-9/-]{0,60}$/.test(b.p) || b.p.startsWith("/stats")) return done();
    const { browser, system, device } = reader(ua), from = b.first === true ? source(b.tag, b.from, request.headers.get("host")) : "";
    add.push("views", `h|${hour}`, `p|${b.p.length > 1 ? b.p.replace(/\/$/, "") : b.p}`);
    // Counted once a visit, so these add up to visits rather than pages.
    if (b.first === true) { const c = request.headers.get("x-vercel-ip-country") ?? ""; add.push("visits", `b|${browser}`, `o|${system}`, `s|${device}`, `c|${/^[A-Z]{2}$/.test(c) ? c : "??"}`); if (from) add.push(`r|${from}`); }
  } else if (EVENTS.includes(b?.t)) add.push(`e|${b.t}`); else return done();
  try {
    const [size] = await redis([["HLEN", key]]);
    // Made-up names cannot fill the database.
    const fields = size > MOST ? add.filter(f => !/^[pr]\|/.test(f)) : add;
    await redis([...fields.map(f => ["HINCRBY", key, f, 1]), ["PFADD", people, id], ["EXPIRE", key, KEEP], ["EXPIRE", people, KEEP],
      ["ZADD", "sash:live", Date.now(), id], ["ZREMRANGEBYSCORE", "sash:live", 0, Date.now() - 300_000], ["EXPIRE", "sash:live", 600]]);
  } catch (e) { console.error(`A visit was not counted: ${e.message}`); }
  return done();
}

const pass = () => secret("stats page, version 1");
const known = request => { const c = request.headers.get("cookie")?.split(/;\s*/).find(x => x.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1); return !!c && !!process.env.STATS_PASSWORD && same(c, pass()); };
const cookie = (request, value, age) => `${COOKIE}=${value}; Path=/api/stats; Max-Age=${age}; HttpOnly; SameSite=Strict${/^(localhost|127\.)/.test(request.headers.get("host") ?? "") ? "" : "; Secure"}`;

/** POST /api/stats: the password, once. The browser keeps a signed cookie for 90 days. An empty one signs out. */
export async function signIn(request) {
  if (!process.env.STATS_PASSWORD || !store().url) return json({ error: "Stats are not set up yet.", setup: true }, 503);
  if (!ours(request)) return json({ error: "This only works from the stats page." }, 403);
  let given;
  try { given = (await request.json()).password; } catch { given = null; }
  if (given === "") return json({ ok: true }, 200, { "set-cookie": cookie(request, "", 0) });
  if (typeof given !== "string" || given.length > 200) return json({ error: "Type the password." }, 400);
  const right = same(given, process.env.STATS_PASSWORD);
  try {
    const key = `sash:try:${secret(address(request)).slice(0, 20)}`, [n] = await redis([["INCR", key], ["EXPIRE", key, 600]]);
    if (n > 10) return json({ error: "That is a lot of tries. Wait ten minutes." }, 429);
    // Only wrong ones are held against anyone.
    if (right) await redis([["DEL", key]]);
  } catch (e) { console.error(e.message); return json({ error: "The database did not answer. Try again in a moment." }, 502); }
  return right ? json({ ok: true }, 200, { "set-cookie": cookie(request, pass(), 60 * 60 * 24 * 90) }) : json({ error: "That is not the password." }, 401);
}

/** What GitHub knows: downloads of each version, and stars. Kept for ten minutes, because GitHub limits how often it answers. */
let github = { at: 0, value: null };
async function project() {
  if (Date.now() - github.at < 600_000) return github.value;
  const ask = path => fetch(`https://api.github.com/repos/${REPO}${path}`, { headers: { accept: "application/vnd.github+json", "user-agent": "sash-stats" }, signal: AbortSignal.timeout(6000), next: { revalidate: 600 } }).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
  try {
    const [repo, releases] = await Promise.all([ask(""), ask("/releases?per_page=30")]);
    github = { at: Date.now(), value: { stars: repo.stargazers_count, versions: releases.map(r => ({ name: r.tag_name.replace(/^v/, ""), downloads: r.assets.reduce((n, a) => n + a.download_count, 0) })) } };
  } catch (e) { console.error(`GitHub did not answer: ${e.message}`); github.at = Date.now() - 540_000; }
  return github.value;
}

/** GET /api/stats?days=7: everything the page shows, for this stretch and the one before it. */
export async function read(request) {
  if (!process.env.STATS_PASSWORD || !store().url) return json({ error: "Stats are not set up yet.", setup: true }, 503);
  if (!known(request)) return json({ error: "Type the password." }, 401);
  const asked = Number(new URL(request.url).searchParams.get("days")), days = [1, 7, 30, 90].includes(asked) ? asked : 7;
  const all = daysBack(days * 2), now = all.slice(days), before = all.slice(0, days);
  try {
    const people = d => d.map(x => `sash:v:${x}`);
    const [got, hub] = await Promise.all([redis([...all.map(d => ["HGETALL", `sash:d:${d}`]), ...now.map(d => ["PFCOUNT", `sash:v:${d}`]), ["PFCOUNT", ...people(now)], ["PFCOUNT", ...people(before)], ["ZCOUNT", "sash:live", Date.now() - 300_000, "+inf"]]), project()]);
    const table = r => { const o = {}; if (Array.isArray(r)) for (let i = 0; i < r.length; i += 2) o[r[i]] = Number(r[i + 1]); else for (const [k, v] of Object.entries(r ?? {})) o[k] = Number(v); return o; };
    const tables = got.slice(0, days * 2).map(table), daily = got.slice(days * 2, days * 3).map(Number), [visitors, visitorsBefore, live] = got.slice(days * 3).map(Number);
    const sum = (rows, f) => rows.reduce((n, r) => n + (r[f] ?? 0), 0), mine = tables.slice(days), old = tables.slice(0, days);
    const total = (rows, v) => ({ visitors: v, visits: sum(rows, "visits"), views: sum(rows, "views"), ...Object.fromEntries(EVENTS.map(e => [e, sum(rows, `e|${e}`)])) });
    const list = letter => {
      const o = new Map();
      for (const r of mine) for (const [k, v] of Object.entries(r)) if (k.startsWith(`${letter}|`)) o.set(k.slice(2), (o.get(k.slice(2)) ?? 0) + v);
      return [...o].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 50);
    };
    return json({
      days, zone: zone(), live, now: total(mine, visitors), before: total(old, visitorsBefore), github: hub,
      line: days === 1 ? Array.from({ length: 24 }, (_, h) => { const k = String(h).padStart(2, "0"); return { at: `${k}:00`, views: mine[0][`h|${k}`] ?? 0 }; }) : now.map((d, i) => ({ at: d, visitors: daily[i], views: mine[i].views ?? 0, download: mine[i]["e|download"] ?? 0 })),
      lists: Object.fromEntries(Object.entries(LISTS).map(([name, letter]) => [name, list(letter)])),
    });
  } catch (e) { console.error(e.message); return json({ error: "The database did not answer. Try again in a moment." }, 502); }
}
