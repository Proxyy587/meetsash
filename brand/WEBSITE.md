# Website design

The site should feel calm, elegant and expensive, though the app is free. When unsure, take something away.

**Principles**
1. One idea per screen. One headline, one or two short sentences, one picture.
2. Empty space does the work. Sections sit 88 to 152 px apart.
3. One serif voice (Newsreader, light and tight) for big lines, with at most one *italic* word. Geist for everything else.
4. A pale grey page, soft white cards, hairline borders, gentle shadows. No boxes inside boxes.
5. Colour comes from the pictures. Vermilion is only for small labels, the focused window and links.
6. Motion is slow and rare. Only transform and opacity. It stops off screen and with Reduce Motion.
7. Light theme only, as the painted scene sets the mood.

**Copy.** Headlines up to 7 words. Card titles up to 6. Card text up to 25 words. Say what it does. No hype, no emoji, no exclamation marks, no statistics walls.

**Never.** Pop-ups, countdowns, banners, badges, fake quotes, logo walls, gradient text, glowing blobs, glass, icons in coloured squares, dashed boxes, code-font labels, numbered eyebrows, dense tables on the home page.

**Shared head**
```html
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;1,6..72,400&display=swap">
<link rel="icon" href="assets/favicon.svg"><link rel="stylesheet" href="css/base.css">
```

**Shared menu** (mark the current page with `aria-current="page"`; on index.html the brand link is `#top`)
```html
<a class="skip" href="#main">Skip to content</a>
<header class="nav"><a class="brand" href="index.html"><img src="assets/icon.svg" alt="" width="28" height="28">Sash</a>
<nav class="links" aria-label="Main"><a href="index.html#demo">Demo</a><a href="index.html#features">Features</a><a href="shortcuts.html">Shortcuts</a><a href="guide.html">Guide</a><a href="index.html#faq">FAQ</a><a href="https://github.com/Proxyy587/meetsash">GitHub</a></nav>
<a class="btn btn-ink" href="https://github.com/Proxyy587/meetsash/releases/latest/download/Sash.dmg">Download</a></header>
```

**Shared footer**
```html
<footer class="footer"><div class="wrap"><a class="brand" href="index.html"><img src="assets/icon.svg" alt="" width="26" height="26">Sash</a>
<nav aria-label="Footer"><a href="shortcuts.html">Shortcuts</a><a href="guide.html">Guide</a><a href="https://github.com/Proxyy587/meetsash">GitHub</a><a href="https://github.com/Proxyy587/meetsash/releases">Releases</a><a href="https://github.com/Proxyy587/meetsash/issues">Report a problem</a></nav>
<small>Free and open source under the MIT License.</small></div></footer>
```
