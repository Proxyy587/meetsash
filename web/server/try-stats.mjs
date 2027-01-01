// Starts the site as Vercel would, with a pretend database full of made-up visits: `node server/try-stats.mjs`. The password is "test".
import { spawn, spawnSync } from "node:child_process";
import { pretendRedis } from "./pretend-redis.mjs";

const empty = process.argv.includes("--empty"), port = process.env.PORT ?? "4174", db = await pretendRedis();
const env = { ...process.env, VERCEL: "1", VERCEL_PROJECT_PRODUCTION_URL: `localhost:${port}`, NEXT_TELEMETRY_DISABLED: "1", STATS_PASSWORD: "test", KV_REST_API_URL: `http://127.0.0.1:${db.port}`, KV_REST_API_TOKEN: "test" };
if (!empty) {
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, some = (rows, n) => rows.map(([name, share]) => [name, Math.round(n * share * (0.7 + r() * 0.6))]).filter(([, c]) => c);
  for (let back = 0; back < 180; back++) {
    const day = new Date(Date.now() - back * 864e5).toISOString().slice(0, 10), n = Math.round((back < 5 ? 420 - back * 60 : 46 + 30 * Math.sin(back / 3)) * (0.7 + r() * 0.6)), views = Math.round(n * 2.1);
    const rows = [["views", views], ["visits", Math.round(n * 1.2)], ["e|download", Math.round(n * 0.22)], ["e|github", Math.round(n * 0.11)], ["e|feedback", Math.round(n * 0.02)],
      ...some([["h|08", 0.1], ["h|11", 0.2], ["h|14", 0.3], ["h|17", 0.25], ["h|20", 0.15]], views), ...some([["p|/", 0.52], ["p|/compare", 0.16], ["p|/shortcuts", 0.12], ["p|/guide", 0.09], ["p|/guides", 0.05], ["p|/changelog", 0.04], ["p|/guides/first-afternoon", 0.02], ["p|/guides/scripts-and-links", 0.01]], views),
      ...some([["r|X", 0.4], ["r|Product Hunt", 0.24], ["r|Direct", 0.2], ["r|Google", 0.09], ["r|GitHub", 0.05], ["r|MacIndex", 0.02]], n), ...some([["c|IN", 0.27], ["c|US", 0.25], ["c|CN", 0.14], ["c|DE", 0.1], ["c|GB", 0.08], ["c|KR", 0.06], ["c|FR", 0.05], ["c|BR", 0.03], ["c|??", 0.01]], n),
      ...some([["b|Chrome", 0.5], ["b|Safari", 0.36], ["b|Firefox", 0.08], ["b|X", 0.06]], n), ...some([["o|Mac", 0.62], ["o|iPhone", 0.2], ["o|Windows", 0.1], ["o|Android", 0.08]], n), ...some([["s|Computer", 0.72], ["s|Phone", 0.26], ["s|Tablet", 0.02]], n)];
    db.data.set(`sash:d:${day}`, new Map(rows)); db.data.set(`sash:v:${day}`, new Set(Array.from({ length: n }, (_, i) => `${back}-${i}`)));
  }
  db.data.set("sash:live", new Map(Array.from({ length: 6 }, (_, i) => [`${i}`, Date.now() + 3e6])));
}
if (!process.argv.includes("--built")) { const b = spawnSync("npx", ["next", "build"], { env, stdio: "inherit" }); if (b.status) process.exit(b.status); }
const site = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", port], { env, stdio: "inherit" });
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { site.kill(); process.exit(); });
