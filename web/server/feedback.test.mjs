import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { pretendDiscord } from "./dev.mjs";

let got = [], reply, discord, POST, OPTIONS, person = 0;
const SITE = "https://proxyy587.github.io", png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

before(async () => {
  discord = await pretendDiscord(m => { got.push(m); return reply?.(); });
  process.env.DISCORD_FEEDBACK_WEBHOOK = `http://127.0.0.1:${discord.port}/webhook`;
  ({ POST, OPTIONS } = await import("./feedback.mjs"));
});
beforeEach(() => { got = []; reply = undefined; person++; });
after(() => discord.close());

const send = async (fields, headers = {}) => {
  const body = new FormData();
  for (const [k, v] of Object.entries(fields)) for (const one of [v].flat()) body.append(k, one);
  const r = await POST(new Request("https://relay.test/api/feedback", { method: "POST", body, headers: { "x-forwarded-for": `10.0.0.${person}`, ...headers } }));
  return { status: r.status, headers: r.headers, ...(await r.json()) };
};

test("posts everything the form had", async () => {
  const r = await send({ kind: "problem", message: "It jumps.", email: "a@b.co", about: "Sash 1.2.0", picture: [new File([png], "secret name.png", { type: "image/png" })] });
  assert.equal(r.status, 200); assert.equal(r.ok, true);
  const [m] = got, [e] = m.embeds;
  assert.equal(e.title, "Problem"); assert.equal(e.description, "It jumps.");
  assert.deepEqual(e.fields, [{ name: "Reply to", value: "a@b.co" }, { name: "Setup", value: "Sash 1.2.0" }]); assert.equal(e.footer.text, "From the app");
  assert.deepEqual(m.files, [{ field: "files[0]", name: "picture-1.png", type: "image/png", size: png.length }]);
  assert.deepEqual(m.allowed_mentions, { parse: [] });
});

test("a message alone is enough", async () => {
  assert.equal((await send({ message: "Nice." })).status, 200);
  assert.equal(got[0].embeds[0].title, "Something else"); assert.deepEqual(got[0].embeds[0].fields, []);
});

test("turns away what it should not post", async () => {
  const file = (b, type = "image/png") => new File([b], "x.png", { type });
  for (const [fields, status] of [
    [{ message: "  " }, 400], [{ message: "x".repeat(3501) }, 400], [{ message: "x", email: "nobody" }, 400],
    [{ message: "x", picture: [file("<script>")] }, 400], [{ message: "x", picture: [1, 2, 3, 4].map(() => file(png)) }, 400],
    [{ message: "x", picture: [file(new Uint8Array(4_000_001))] }, 413],
  ]) assert.equal((await send(fields)).status, status);
  assert.equal(got.length, 0);
});

test("a script that fills in the hidden field is told yes, and nothing is posted", async () => {
  assert.equal((await send({ message: "Buy now", website: "https://spam.test" })).status, 200);
  assert.equal(got.length, 0);
});

test("only our own site may use it from a browser", async () => {
  assert.equal((await send({ message: "x" }, { origin: "https://else.test" })).status, 403);
  assert.equal((await send({ message: "x" }, { origin: "https://www.meetsash.site", host: "www.meetsash.site" })).status, 200); got = [];
  const r = await send({ message: "x", about: "Safari" }, { origin: SITE });
  assert.equal(r.headers.get("access-control-allow-origin"), SITE);
  assert.equal(got[0].embeds[0].footer.text, "From the website");
  const p = OPTIONS(new Request("https://relay.test", { method: "OPTIONS", headers: { origin: SITE } }));
  assert.equal(p.status, 204); assert.equal(p.headers.get("access-control-allow-origin"), SITE);
});

test("tags the maintainer and nobody else", async () => {
  process.env.DISCORD_FEEDBACK_USER_ID = "42";
  await send({ message: "@everyone <@7> hello" });
  delete process.env.DISCORD_FEEDBACK_USER_ID;
  assert.equal(got[0].content, "<@42>"); assert.deepEqual(got[0].allowed_mentions, { parse: [], users: ["42"] });
});

test("hidden links are shown as they are", async () => {
  await send({ message: "[your bank](https://evil.test)" });
  assert.equal(got[0].embeds[0].description, "\\[your bank](https://evil.test)");
});

test("the sixth message in ten minutes has to wait", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await send({ message: "x" })).status, 200);
  assert.equal((await send({ message: "x" })).status, 429); assert.equal(got.length, 5);
});

test("waits when Discord asks for it, and says so when Discord fails", async () => {
  let n = 0;
  reply = () => (n++ ? undefined : new Response("{}", { status: 429, headers: { "retry-after": "0.05" } }));
  assert.equal((await send({ message: "x" })).status, 200); assert.equal(got.length, 2);
  reply = () => new Response("{}", { status: 404 });
  const r = await send({ message: "x" });
  assert.equal(r.status, 502); assert.match(r.error, /did not get through/);
});
