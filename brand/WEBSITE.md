# Website

The site lives in `web/`. It is a Next.js app exported as plain files, and GitHub Pages serves it.

```sh
cd web
pnpm install
pnpm dev                   # http://localhost:4173/meetsash
pnpm check && pnpm build   # what GitHub runs
```

## Look

- **Type:** Newsreader at regular weight for large headings, with one word in italics. Geist for text and controls. Headings and media are centred; long text and tables are left-aligned.
- **Colour:** cool light greys with one accent, vermilion. Use the darker vermilion for buttons and small text.
- **Scenes:** the painted morning opens the home page and the dusk closes every page. Nothing else is decorated.
- **Pictures:** real captures of Sash and real windows. No drawn app windows.
- **Motion:** 200 to 600 ms, transform and opacity only, and off when the reader asks for less motion.

## Words

- Short sentences and plain words. Say what happens, then why it helps.
- Every comparison says that we make Sash, links its sources and gives the date we checked.
- State limits next to the claim they limit.

Comparisons, guides and the changelog are in `web/content/`.

## Hosting

GitHub Pages publishes every push to `main`. The site also runs on Vercel: import the repository and set **Root Directory** to `web`. `next.config.ts` picks the right address for each.
