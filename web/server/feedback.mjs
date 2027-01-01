// Takes a feedback form from the app or the website and posts it to Discord. The webhook address stays here, in the
// DISCORD_FEEDBACK_WEBHOOK setting, because anyone who has it can post to the channel or delete the webhook.
// Nothing is stored or logged.

const KINDS = { problem: ["Problem", 0xf2452d], idea: ["Idea", 0xffb52e], other: ["Something else", 0x4668b8] };
const MOST = { message: 3500, email: 254, about: 300, pictures: 3, bytes: 4_000_000 };
/** The copy on GitHub Pages posts here too. The site that runs this may always use it. */
const SITES = ["https://proxyy587.github.io", ...(process.env.ALLOWED_ORIGINS ?? "").split(",").map(s => s.trim()).filter(Boolean)];

/** The first bytes say what a file really is. Its name and stated type are only claims. */
const picture = b => {
  const at = (i, ...v) => v.every((x, k) => b[i + k] === x);
  if (at(0, 0xff, 0xd8, 0xff)) return ["jpg", "image/jpeg"];
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return ["png", "image/png"];
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return ["webp", "image/webp"];
};

/** Five messages in ten minutes from one address. Each copy of this function counts alone, so it slows people down but does not stop a flood. */
const seen = new Map();
const tooMany = who => {
  const now = Date.now(), recent = (seen.get(who) ?? []).filter(t => now - t < 600_000);
  if (seen.size > 5000) seen.clear();
  if (recent.length >= 5) return true;
  seen.set(who, [...recent, now]);
  return false;
};

/** Discord draws [words](address) as a link that hides where it goes. Feedback never needs that. */
const plain = s => s.replace(/\[/g, "\\[");

const allowed = request => {
  const from = request.headers.get("origin");
  return !from || SITES.includes(from) || (URL.canParse(from) && new URL(from).host === request.headers.get("host"));
};

const answer = (request, status, error) => {
  const from = request.headers.get("origin"), headers = { "cache-control": "no-store", vary: "origin" };
  if (SITES.includes(from)) Object.assign(headers, { "access-control-allow-origin": from, "access-control-allow-methods": "POST", "access-control-max-age": "86400" });
  return status === 204 ? new Response(null, { status, headers }) : Response.json(error ? { error } : { ok: true }, { status, headers });
};

export const OPTIONS = request => answer(request, 204);

export async function POST(request) {
  const no = (status, error) => answer(request, status, error);
  const hook = process.env.DISCORD_FEEDBACK_WEBHOOK, from = request.headers.get("origin");
  if (!hook) return no(503, "Feedback is not set up yet.");
  if (!allowed(request)) return no(403, "Feedback cannot be sent from this site.");
  if (Number(request.headers.get("content-length")) > MOST.bytes + 50_000) return no(413, "The pictures are too large.");

  let form;
  try { form = await request.formData(); } catch { return no(400, "The message could not be read."); }
  const text = name => { const v = form.get(name); return typeof v === "string" ? v.trim() : ""; };

  // People never see this field, so only a script fills it in. It gets a yes and nothing is sent.
  if (text("website")) return no(200);

  const kind = Object.hasOwn(KINDS, text("kind")) ? text("kind") : "other", message = text("message"), email = text("email"), about = text("about").slice(0, MOST.about);
  if (!message) return no(400, "Write a message first.");
  if (message.length > MOST.message) return no(400, "The message is too long.");
  if (email && (email.length > MOST.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return no(400, "Check the email address.");

  const files = form.getAll("picture").filter(f => typeof f !== "string" && f.size);
  if (files.length > MOST.pictures) return no(400, `Send ${MOST.pictures} pictures at most.`);
  if (files.reduce((n, f) => n + f.size, 0) > MOST.bytes) return no(413, "The pictures are too large.");
  const pictures = [];
  for (const f of files) {
    const bytes = new Uint8Array(await f.arrayBuffer()), type = picture(bytes);
    if (!type) return no(400, "Only JPEG, PNG and WebP pictures can be sent.");
    pictures.push([bytes, ...type]);
  }
  if (tooMany(request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "")) return no(429, "That is a lot of messages. Try again in ten minutes.");

  const [title, color] = KINDS[kind], fields = [["Reply to", email], ["Setup", about]].filter(([, v]) => v).map(([name, v]) => ({ name, value: plain(v) }));
  // Only the maintainer is tagged. `parse: []` keeps an @everyone in a message from ringing anyone else's phone.
  const id = process.env.DISCORD_FEEDBACK_USER_ID ?? "", who = /^\d+$/.test(id) ? { content: `<@${id}>`, allowed_mentions: { parse: [], users: [id] } } : { allowed_mentions: { parse: [] } };
  const payload = { username: "Sash feedback", ...who, embeds: [{ title, color, description: plain(message), fields, footer: { text: from ? "From the website" : "From the app" }, timestamp: new Date().toISOString() }] };
  const post = () => {
    const body = new FormData();
    body.append("payload_json", JSON.stringify(payload));
    pictures.forEach(([bytes, ext, type], i) => body.append(`files[${i}]`, new Blob([bytes], { type }), `picture-${i + 1}.${ext}`));
    return fetch(`${hook}?wait=true`, { method: "POST", body, signal: AbortSignal.timeout(15_000) });
  };
  try {
    let r = await post();
    if (r.status === 429) {
      const wait = Number(r.headers.get("retry-after")) || 1;
      if (wait <= 5) { await new Promise(done => setTimeout(done, wait * 1000)); r = await post(); }
    }
    if (r.ok) return no(200);
    console.error(`Discord answered ${r.status}`);
  } catch (e) { console.error(`Discord did not answer: ${e.name}`); }
  return no(502, "The message did not get through. Try again in a moment.");
}
