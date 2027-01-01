// Serves out/ under /meetsash the way GitHub Pages does: `node scripts/preview.mjs [port]`.
import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../out/", import.meta.url)), base = "/meetsash", port = Number(process.argv[2] || 4174);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".mp4": "video/mp4", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml", ".json": "application/json" };
const file = path => { try { const s = statSync(path); return s.isFile() ? s : null; } catch { return null; } };

createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (!url.startsWith(base)) { res.writeHead(302, { location: `${base}/` }).end(); return; }
  const path = join(root, normalize(url.slice(base.length) || "/"));
  let hit = [path, `${path}.html`, join(path, "index.html")].find(file), code = 200;
  if (!hit) { hit = join(root, "404.html"); code = 404; }
  const { size } = statSync(hit), type = types[extname(hit)] || "application/octet-stream";
  const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range || "");
  if (range) {
    const start = Number(range[1]), end = range[2] ? Number(range[2]) : size - 1;
    res.writeHead(206, { "content-type": type, "content-range": `bytes ${start}-${end}/${size}`, "content-length": end - start + 1, "accept-ranges": "bytes" });
    createReadStream(hit, { start, end }).pipe(res);
  } else {
    res.writeHead(code, { "content-type": type, "content-length": size, "accept-ranges": "bytes" });
    createReadStream(hit).pipe(res);
  }
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}${base}/`));
