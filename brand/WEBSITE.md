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
- **The cable car line:** Sash as a picture. Each cabin is a window with its own width, they share one line, and when another joins none of them shrink. By day it opens the home page, at dusk it closes every page. Keep it to those two places and the not-found page.
- **The picture is the control:** no panel of buttons under a demo. Point at the cable to hang a cabin, use a cabin's own lights to close it or open one beside it, drag or throw the line. The code is in `web/lib/ropeway.ts`, the art in `brand/scene/`.
- **It opens from the clouds:** sky and headline first, then clouds, towers, cable and cabins, in about two seconds and only once the pictures are loaded. The footer does the same when you reach it.
- **Sections show themselves:** *How it works* plays as you scroll, and its windows can be dragged at any time. The other sections run while they are in view and follow the pointer. Nothing waits for a click.
- **Icons:** our own set in `web/components/glyph.tsx`, on a 24 point grid with one part in vermilion. Do not mix in another icon set.
- **Pictures:** apart from the cabins, real captures of Sash and real windows. The pictures inside the captured Safari and Preview windows are ours.
- **Motion:** 200 to 600 ms, transform and opacity only, and off when the reader asks for less motion.

## Words

- Short sentences and plain words. Say what happens, then why it helps.
- Every comparison says that we make Sash, links its sources and gives the date we checked.
- State limits next to the claim they limit.

Comparisons, guides and the changelog are in `web/content/`.

## Hosting

GitHub Pages publishes every push to `main`. Browsers keep a page for ten minutes, so each release also carries the style and script files of the one before (`web/scripts/keep-previous.mjs`). The site also runs on Vercel: import the repository and set **Root Directory** to `web`. `next.config.ts` picks the right address for each.
