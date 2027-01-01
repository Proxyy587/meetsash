// Runs the feedback server on this Mac, for trying the dialogs: `node server/dev.mjs`. Without DISCORD_FEEDBACK_WEBHOOK it starts a pretend
// Discord that prints what would have been posted.
import { createServer } from "node:http";

export const serve = (handler, port = 0) => new Promise(ready => {
  const s = createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) headers.set(k, String(v));
    const r = await handler(new Request(`http://localhost${req.url}`, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined }));
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer()));
  }).listen(port, "127.0.0.1", () => ready({ port: s.address().port, close: () => s.close() }));
});

/** Answers like a Discord webhook and hands each message to `got`. */
export const pretendDiscord = got => serve(async request => {
  const form = await request.formData(), files = [...form].filter(([k]) => k.startsWith("files[")).map(([field, f]) => ({ field, name: f.name, type: f.type, size: f.size }));
  return got({ ...JSON.parse(form.get("payload_json")), files }) ?? Response.json({ id: "1" });
});

if (import.meta.main) {
  if (!process.env.DISCORD_FEEDBACK_WEBHOOK) {
    const { port } = await pretendDiscord(m => console.log(JSON.stringify(m, null, 2)));
    process.env.DISCORD_FEEDBACK_WEBHOOK = `http://127.0.0.1:${port}/webhook`;
  }
  process.env.ALLOWED_ORIGINS ??= "http://localhost:4173,http://localhost:4174";
  const { POST, OPTIONS } = await import("./feedback.mjs");
  const { port } = await serve(r => (r.method === "POST" ? POST : r.method === "OPTIONS" ? OPTIONS : () => new Response(null, { status: 405 }))(r), Number(process.env.PORT ?? 4180));
  console.log(`http://localhost:${port}/api/feedback`);
}
