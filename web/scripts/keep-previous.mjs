// Browsers keep a page for ten minutes, and each release renames its style and script files.
// This copies the files the live pages still ask for into the new build, so a kept page never loses its styles.
// It never fails a release: without the old files the new site is still complete.
import { existsSync } from "node:fs";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { dirname, join, normalize } from "node:path";

const live = (process.argv[2] ?? "https://proxyy587.github.io/meetsash").replace(/\/$/, ""), out = "out";
const get = async url => { const r = await fetch(url, { signal: AbortSignal.timeout(10_000) }); if (!r.ok) throw new Error(`${r.status} ${url}`); return r; };

const pages = (await readdir(out, { recursive: true })).filter(f => f.endsWith(".html"));
const wanted = new Set();
await Promise.all(pages.map(async f => {
  try {
    const html = await (await get(`${live}/${f.replace(/index\.html$/, "")}`)).text();
    for (const [, file] of html.matchAll(/\/(_next\/static\/[\w./~-]+\.(?:css|js|woff2))/g)) wanted.add(file);
  } catch (e) { console.warn(`skipped ${f}: ${e.message}`); }
}));

let kept = 0;
await Promise.all([...wanted].map(async file => {
  const to = normalize(join(out, file));
  if (!to.startsWith(join(out, "_next", "static")) || existsSync(to)) return;
  try { const body = Buffer.from(await (await get(`${live}/${file}`)).arrayBuffer()); await mkdir(dirname(to), { recursive: true }); await writeFile(to, body); kept++; } catch (e) { console.warn(`not kept: ${e.message}`); }
}));
console.log(`Kept ${kept} of ${wanted.size} files that live pages use.`);
