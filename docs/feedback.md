# Feedback

The feedback forms in the app and on the website both post to `/api/feedback` on the website, and that posts to a Discord channel. The app cannot talk to Discord itself: a webhook address is a password, and anything inside an app or a page can be read. So the address stays in the website's settings on Vercel. Nothing is stored.

## Set it up

1. In Discord, open the channel's settings, then **Integrations > Webhooks > New Webhook**, and copy its URL.
2. Import this repository in [Vercel](https://vercel.com/new) and set **Root Directory** to `web`.
3. Add these under **Environment Variables**, then deploy. After changing one, deploy again.

| Name | Value |
| --- | --- |
| `DISCORD_FEEDBACK_WEBHOOK` | The webhook URL |
| `DISCORD_FEEDBACK_USER_ID` | Optional. Your Discord user ID, to be tagged on each message |
| `ALLOWED_ORIGINS` | Optional. Other websites that may send feedback here, separated by commas |

4. Put your own address in `web/FEEDBACK_ADDRESS`, for example `https://www.example.com/api/feedback`. The app and the GitHub Pages copy of the site read it when they are built. Use the address that does not redirect. If the file is empty, their buttons open GitHub issues. So does the button on Vercel while there is no webhook.

If people send junk, add a rate limiting rule for `/api/feedback` under **Firewall** in Vercel. The code has a limit of its own, but each running copy counts separately. If the webhook ever leaks, delete it in Discord and make a new one.

## Try it

In `web`:

```sh
node server/dev.mjs                     # runs it on this Mac with a pretend Discord that prints each message
node --env-file=.env server/dev.mjs     # posts to the real channel. Copy .env.example to .env first, git ignores it
node --test server/*.test.mjs           # tests, of the stats too
```

`SASH_FEEDBACK_URL=http://localhost:4180/api/feedback .build/debug/Sash` points a debug build of the app at it, and `FEEDBACK_URL` does the same for the website.
