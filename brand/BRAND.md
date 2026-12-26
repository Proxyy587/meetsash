# Sash brand

Sash puts your windows side by side on one long strip. The name plays on a window sash and a sash worn across the body. The icon is both: a strip of windows running from shoulder to hip, with the one you are using lit.

## Colours

| Name | Hex | Use |
| --- | --- | --- |
| Vermilion | `#F2452D` | Primary. The sash, buttons, large type |
| Deep vermilion | `#C8301A` | Small text and links on light backgrounds, buttons with small labels |
| Marigold | `#FFB52E` | Small accents, sparingly |
| Ink | `#10131A` | Text on light, dark backgrounds |
| Dark surface | `#171B24` | Panels on Ink |
| Slate | `#5B6472` | Secondary text on light |
| Mist | `#EEF1F5` | Light background, secondary text on dark |
| White | `#FFFFFF` | Background, text on dark |

### Contrast

Calculated with the WCAG 2 formula. Normal text needs 4.5. Large text (24 px, or 18.7 px bold) and controls need 3.

| Text colour | On White | On Mist | On Ink | On Dark surface |
| --- | --- | --- | --- | --- |
| Vermilion | 3.71, large only | 3.27, large only | 5.01 | 4.65 |
| Deep vermilion | 5.39 | 4.76 | 3.45, large only | 3.19, large only |
| Marigold | 1.76, no | 1.56, no | 10.53 | 9.77 |
| Ink | 18.58 | 16.40 | - | - |
| Slate | 5.98 | 5.28 | 3.11, large only | 2.88, no |
| Mist | - | - | 16.40 | 15.21 |
| White | - | - | 18.58 | 17.23 |

On a Vermilion button, White is 3.71 (large only) and Ink is 5.01. For small white labels, use a Deep vermilion button: 5.39.

## Logo

| File | Use |
| --- | --- |
| `logo-light.svg`, `logo-dark.svg` | Mark and name, for light and dark backgrounds |
| `mark.svg` | One colour, follows the text colour. Menu bar at 18 pt, small spaces |
| `icon.svg`, `icon-1024.png`, `icon-512.png` | The app icon |
| `favicon.svg` | Browser tabs, 16 to 48 px |
| `social.png` | GitHub and link previews, 1280 x 640 |

- **Clear space:** keep the width of one red pane free on every side of the logo. Around the icon, one tenth of its width.
- **Smallest size:** logo 20 px high, mark 16 px, icon 16 px.
- The sash always runs from top left to bottom right. Do not flip, rotate, stretch, recolour or outline it.
- Do not put the colour logo on Vermilion or a busy photo. Use the mark in White or Ink.
- The letters in the logo are drawn, not typed. Do not rebuild them in a font.

The Mac app icon is drawn by `scripts/icon.swift`. If you change it, change `icon.svg` and the PNG files too.

## Type and shape

Use the system font: SF Pro on Mac. On the website, Newsreader for large headings and Geist for everything else. Bold for headings, regular for text. Surfaces are flat, with one light shadow at most. No purple gradients, no glass effects.

## Voice

Plain, warm, short. Say what happens, then stop. No emoji.

- Yes: "Sash is a free app that lines up your open windows in one row."
- Yes: "Open another window. Nothing shrinks."
- No: "Room for every window." It sounds nice and says nothing. The first line must tell a stranger what they get.
- No: "Supercharge your workflow with next-generation tiling."

Say "strip", "column" and "window". Say "free and open source", and link to the code.
