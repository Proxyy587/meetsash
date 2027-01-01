import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { pretendRedis } from "./pretend-redis.mjs";
import { hit, read, reader, signIn, source } from "./stats.mjs";

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15", PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1";
let db; const real = globalThis.fetch;
before(async () => {
  db = await pretendRedis();
  Object.assign(process.env, { KV_REST_API_URL: `http://127.0.0.1:${db.port}`, KV_REST_API_TOKEN: "test", STATS_PASSWORD: "open sesame" });
  // The tests never ask the real GitHub.
  globalThis.fetch = (u, o) => String(u).startsWith("https://api.github.com") ? Promise.resolve(Response.json(String(u).includes("/releases") ? [{ tag_name: "v1.2.0", assets: [{ download_count: 37 }] }] : { stargazers_count: 5 })) : real(u, o);
});
after(() => { db.close(); globalThis.fetch = real; });

const ask = (path, { body, ua = MAC, ip = "203.0.113.1", origin = "https://www.meetsash.site", cookie, country = "IN" } = {}) => new Request(`https://www.meetsash.site${path}`, { method: body === undefined ? "GET" : "POST", body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body), headers: { host: "www.meetsash.site", origin, "user-agent": ua, "x-forwarded-for": ip, "x-vercel-ip-country": country, ...(cookie && { cookie }) } });
const enter = async () => (await signIn(ask("/api/stats", { body: { password: "open sesame" } }))).headers.get("set-cookie").split(";")[0];
const stats = async (days = 7) => (await read(ask(`/api/stats?days=${days}`, { cookie: await enter() }))).json();

test("counts people, visits, pages and presses", async () => {
  const view = (p, first, o = {}, more = {}) => hit(ask("/api/hit", { body: { t: "view", p, first, ...more }, ...o }));
  assert.equal((await view("/", true, {}, { from: "https://www.producthunt.com/posts/sash-2" })).status, 204);
  await view("/shortcuts", false);
  await view("/", true, {}, { from: "https://t.co/abc" });                               // the same person again
  await view("/compare", true, { ip: "198.51.100.7", ua: PHONE, country: "DE" }, { tag: "reddit" });
  await hit(ask("/api/hit", { body: { t: "download" } }));
  for (const days of [1, 7, 30, 90]) {
    const s = await stats(days);
    assert.deepEqual([s.now.visitors, s.now.visits, s.now.views, s.now.download, s.live], [2, 3, 4, 1, 2], `${days} days`);
    assert.equal(s.line.length, days === 1 ? 24 : days); assert.equal(s.line.reduce((n, x) => n + x.views, 0), 4);
  }
  const { lists, github } = await stats();
  assert.deepEqual(lists.page, [{ name: "/", count: 2 }, { name: "/shortcuts", count: 1 }, { name: "/compare", count: 1 }]);
  assert.deepEqual(lists.source.map(x => x.name).sort(), ["Product Hunt", "Reddit", "X"]);
  assert.deepEqual(lists.country, [{ name: "IN", count: 2 }, { name: "DE", count: 1 }]);
  assert.deepEqual(lists.device, [{ name: "Computer", count: 2 }, { name: "Phone", count: 1 }]);
  assert.deepEqual(github, { stars: 5, versions: [{ name: "1.2.0", downloads: 37 }] });
});

test("keeps no address and no browser string", () => {
  const all = JSON.stringify([...db.data].map(([k, v]) => [k, [...(v.entries?.() ?? [v])]]));
  for (const s of ["203.0.113.1", "198.51.100.7", "Mozilla", "abc"]) assert.ok(!all.includes(s), s);
});

test("ignores robots, other sites, odd pages and nonsense", async () => {
  const was = (await stats()).now;
  const tries = [{ ua: "Googlebot/2.1" }, { ua: "" }, { origin: "https://elsewhere.example" }, { body: { t: "view", p: "/stats", first: true } }, { body: { t: "view", p: "/<script>" } }, { body: { t: "view", p: 5 } }, { body: { t: "buy" } }, { body: "{" }, { body: "null" }, { body: "x".repeat(3000) }];
  for (const o of tries) assert.equal((await hit(ask("/api/hit", { body: { t: "view", p: "/", first: true }, ip: "192.0.2.9", ...o }))).status, 204);
  assert.deepEqual((await stats()).now, was);
  // Someone reading inside Telegram is a person. Its robot is not.
  for (const ua of ["TelegramBot (like TwitterBot)", "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36 Telegram-Android/12.0"]) await hit(ask("/api/hit", { body: { t: "view", p: "/", first: true }, ip: "192.0.2.10", ua }));
  assert.equal((await stats()).now.visits, was.visits + 1);
});

test("slows down a flood", async () => {
  const was = (await stats()).now.views;
  for (let i = 0; i < 80; i++) await hit(ask("/api/hit", { body: { t: "view", p: "/" }, ip: "192.0.2.77" }));
  assert.equal((await stats()).now.views, was + 60);
});

test("shows nothing without the password", async () => {
  assert.equal((await read(ask("/api/stats"))).status, 401);
  assert.equal((await read(ask("/api/stats", { cookie: "sash_stats=guess" }))).status, 401);
  assert.equal((await signIn(ask("/api/stats", { body: { password: "open sesame" }, origin: "https://elsewhere.example" }))).status, 403);
  const wrong = () => signIn(ask("/api/stats", { body: { password: "guess" }, ip: "192.0.2.50" }));
  for (let i = 0; i < 10; i++) assert.equal((await wrong()).status, 401);
  assert.equal((await wrong()).status, 429);
  // The right one does not help either until the wait is over, or guessing would still pay.
  assert.equal((await signIn(ask("/api/stats", { body: { password: "open sesame" }, ip: "192.0.2.50" }))).status, 429);
  for (let i = 0; i < 12; i++) assert.equal((await signIn(ask("/api/stats", { body: { password: "open sesame" }, ip: "192.0.2.51" }))).status, 200);
  const r = await signIn(ask("/api/stats", { body: { password: "open sesame" } })), c = r.headers.get("set-cookie");
  assert.match(c, /HttpOnly; SameSite=Strict; Secure$/); assert.ok(!c.includes("sesame"));
});

test("says so when it is not set up", async () => {
  const url = process.env.KV_REST_API_URL; delete process.env.KV_REST_API_URL;
  assert.equal((await hit(ask("/api/hit", { body: { t: "view", p: "/" } }))).status, 204);
  assert.equal((await read(ask("/api/stats"))).status, 503);
  process.env.KV_REST_API_URL = "http://127.0.0.1:9";
  assert.equal((await hit(ask("/api/hit", { body: { t: "view", p: "/" }, ip: "192.0.2.60" }))).status, 204);
  assert.equal((await signIn(ask("/api/stats", { body: { password: "x" } }))).status, 502);
  process.env.KV_REST_API_URL = url;
});

test("reads browsers and sources", () => {
  assert.deepEqual(reader(MAC), { browser: "Safari", system: "Mac", device: "Computer" });
  assert.deepEqual(reader(PHONE), { browser: "Chrome", system: "iPhone", device: "Phone" });
  assert.equal(source("", "https://news.ycombinator.com/item?id=1"), "Hacker News");
  assert.equal(source("", "https://www.meetsash.site/guides", "www.meetsash.site"), "");
  assert.equal(source("", ""), "Direct"); assert.equal(source("badge-sash-2", "https://a.example"), "badge-sash-2");
  assert.equal(source("", "https://evilx.com/"), "evilx.com"); assert.equal(source("", "https://blog.example.org/a?b=c"), "blog.example.org");
});
