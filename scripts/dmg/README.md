# The window you see when you open Sash.dmg

- `sky.png` is the picture behind the icons, 720 by 560 points at 144 dpi. It is painted by `installer()` in `brand/scene/index.html`, and `finish.mjs` there writes it here.
- `layout.DS_Store` is Finder's record of the window: 720 by 540 points, icons of 112, Sash at (190, 246) and Applications at (530, 246), with `sky.png` behind them.

`scripts/package.sh` copies both into the disk image, so a build never opens Finder. To move something, make the image writable, arrange its window in Finder, and copy its `.DS_Store` here. The disk must be called Sash, and the picture must stay at `.background/sky.png`.
