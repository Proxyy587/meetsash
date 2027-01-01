// Enough of Upstash's Redis to try the stats on this Mac. It keeps everything in memory.
import { serve } from "./dev.mjs";

export const pretendRedis = (data = new Map()) => {
  const get = (k, make) => { if (!data.has(k)) data.set(k, make()); return data.get(k); };
  const run = ([c, k, ...a]) => {
    switch (c) {
      case "HLEN": return data.get(k)?.size ?? 0;
      case "HINCRBY": { const h = get(k, () => new Map()), n = (h.get(a[0]) ?? 0) + Number(a[1]); h.set(a[0], n); return n; }
      case "HGETALL": return [...(data.get(k) ?? [])].flat().map(String);
      case "PFADD": get(k, () => new Set()).add(a[0]); return 1;
      case "PFCOUNT": return new Set([k, ...a].flatMap(x => [...(data.get(x) ?? [])])).size;
      case "ZADD": get(k, () => new Map()).set(a[1], Number(a[0])); return 1;
      case "ZREMRANGEBYSCORE": { const z = get(k, () => new Map()); for (const [m, s] of z) if (s <= a[1]) z.delete(m); return 0; }
      case "ZCOUNT": return [...(data.get(k)?.values() ?? [])].filter(s => s >= a[0]).length;
      case "INCR": data.set(k, (data.get(k) ?? 0) + 1); return data.get(k);
      case "DEL": return data.delete(k) ? 1 : 0;
      case "EXPIRE": return 1;
      default: throw new Error(`Not pretended: ${c}`);
    }
  };
  return serve(async r => r.headers.get("authorization") !== "Bearer test" ? Response.json({ error: "no" }, { status: 401 }) : Response.json((await r.json()).map(c => ({ result: run(c) })))).then(s => ({ ...s, data }));
};
