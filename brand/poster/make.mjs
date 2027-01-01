// Draws benchmarks.png, the picture for posts about speed: node brand/poster/make.mjs
// Change the numbers here after a new scripts/bench.sh. web/content/speed.ts has the same ones.
import { execFileSync } from "node:child_process"; import { readFileSync, rmSync, writeFileSync } from "node:fs"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url";
// The people come from the painted scene. Its cloud painter wants a browser, but nothing here paints clouds.
globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}) }) }) };
const { person } = await import("../scene/cabin.js");
const before = 283, now = 12;

const here = dirname(fileURLToPath(import.meta.url)), url = p => `file://${join(here, "../..", p)}`;
const tall = 500, line = 752, height = ms => ms / before * tall;
const window = `<i class="win" style="height:${height(before)}px"><s><u style="background:#ff6259"></u><u style="background:#ffc130"></u><u style="background:#33cc4b"></u></s><em><svg viewBox="0 0 100 60">${person(50, 60, "man", false)}</svg></em></i>`;
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:N;src:url(${url("brand/fonts/NewsreaderSash-Regular.ttf")})}@font-face{font-family:N;font-style:italic;src:url(${url("brand/fonts/NewsreaderSash-Italic.ttf")})}
@font-face{font-family:G;font-weight:100 900;src:url(${url("web/node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2")})}
*{margin:0;box-sizing:border-box}body{width:1600px;height:900px;overflow:hidden;position:relative;background:linear-gradient(#2343a6,#3560c6 42%,#5b8de0 72%,#9dc0f0);color:#fff;font:500 36px/1.35 G;-webkit-font-smoothing:antialiased}
.cloud{position:absolute;inset-inline:0}.say{position:absolute;left:110px;top:150px}.logo svg{height:64px;width:auto;margin-left:-4px}h1{font:400 98px/1.06 N;letter-spacing:-.03em;margin:56px 0 34px;white-space:nowrap}
.side{position:absolute;width:250px;text-align:center}.top{bottom:${900 - line}px}.top b{display:block;font:400 84px/1 N;letter-spacing:-.035em;margin:0 -30px 14px;white-space:nowrap}.low{top:${line + 14}px;font-size:40px;font-weight:600;color:#2a2140}
.win,.bar{display:flex;flex-direction:column;border:4px solid #2a2140;border-bottom:0;border-radius:22px 22px 0 0;overflow:hidden;background:#fdf6e6}.bar{border-radius:10px 10px 0 0;background:#f2452d}
.win s{display:flex;gap:7px;align-items:center;height:42px;padding-left:16px;background:#4668b8;border-bottom:4px solid #2a2140}.win u{width:15px;height:15px;border-radius:50%;border:2.4px solid #2a2140}
.win em{flex:1;margin:16px 16px 18px;border:4px solid #2a2140;border-radius:12px;background:linear-gradient(115deg,transparent 40%,#ffffff40 40% 52%,transparent 52%),linear-gradient(#4c78c9,#8db6ea 62%,#d4e5f8);display:flex;align-items:flex-end;overflow:hidden}.win em svg{width:100%;display:block}
.note{position:absolute;right:80px;bottom:26px;width:720px;text-align:center;font-size:22px;color:#4b4266}
</style><body>
<div class="cloud" style="top:688px;height:212px;background:url(${url("web/public/scene/day-mid.webp")}) 20px 0/1500px auto repeat-x"></div>
<div class="cloud" style="top:776px;height:124px;background:linear-gradient(#fff8ee00,#fff8ee 60%)"></div>
<svg style="position:absolute;inset:0" width="1600" height="900"><path d="M0 ${line}H1600" stroke="#2a2140" stroke-width="7"/><path d="M0 ${line - 1}H1600" stroke="#8a92c0" stroke-width="2"/></svg>
<div class="say"><div class="logo">${readFileSync(join(here, "../logo-dark.svg"), "utf8")}</div><h1>Switch windows.<br>Type <i>right away.</i></h1><p>The wait before you can type,<br>before and after Sash 1.2.1</p></div>
<div class="side top" style="left:920px"><b>${before} ms</b>${window}</div><div class="side top" style="left:1240px"><b>${now} ms</b><i class="bar" style="height:${height(now)}px"></i></div>
<div class="side low" style="left:920px">Before</div><div class="side low" style="left:1240px">Now</div>
<p class="note">Middle result on an M4 Mac, in apps that answer quickly</p>`;
const page = join(here, "page.html"); writeFileSync(page, html);
execFileSync("swift", [join(here, "snap.swift"), page, join(here, "benchmarks.png")], { stdio: "inherit" });
rmSync(page);
