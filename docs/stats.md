# Website stats

The website counts its own visits and shows them at `/stats`, to whoever has the password. The code is in `web/server/stats.mjs` and `web/components/stats.tsx`. The Sash app has nothing to do with it and counts nothing.

For now the copy on Vercel also uses [Vercel Web Analytics](https://vercel.com/docs/analytics/privacy-policy), which sets no cookies either. It is one line in `web/app/layout.tsx`, and it goes away once our own stats have taken over. The badges in the footer load one picture from Product Hunt.

## What is counted

- Pages opened, and on the first one: the country, the kind of browser, system and device, and the site or link that led there.
- Presses on Download, GitHub and Feedback.
- How many different visitors there were. An address and browser name are mixed with a secret and put into a [counter](https://en.wikipedia.org/wiki/HyperLogLog) that can say how many it has seen, but not who. They are not saved.
- Who is here now: the same mixed code, kept for ten minutes at most.

There are no cookies for visitors, and nothing that follows anyone to another site. Robots are left out. Counts are kept for 400 days.

GitHub reports downloads and stars. Those downloads include updates that Sash fetched by itself.

## Set it up

1. In your Vercel project, open **Storage**, create an **Upstash for Redis** database and connect it to the project. The free plan is enough. Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` by itself.
2. Under **Settings > Environment Variables**, add these.

| Name | Value |
| --- | --- |
| `STATS_PASSWORD` | A password you choose. Long is better. Changing it later signs everyone out and starts counting visitors afresh |
| `STATS_TIMEZONE` | Optional. Where a day starts and ends, for example `Asia/Kolkata`. UTC when empty |

3. Deploy again, then open `/stats`. The browser you sign in with is no longer counted.

Without these, nothing is counted and the page says what is missing. The copy on GitHub Pages never counts.

To see where people come from, add a tag to links you share, such as `https://www.example.com/?ref=newsletter`.

## Try it

In `web`, this fills a pretend database with made-up visits and starts the site at http://localhost:4174/stats. The password is `test`.

```sh
node server/try-stats.mjs
```
