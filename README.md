<p align="center">
  <a href="https://proxyy587.github.io/meetsash/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="brand/logo-dark.svg">
      <img src="brand/logo-light.svg" alt="Sash" height="72">
    </picture>
  </a>
</p>

<p align="center">
  <b>Your Mac windows, side by side.</b><br>
  Sash is a free, open source app that lines up your open windows in one row. Slide to the one you need, instead of digging through a pile.
</p>

<p align="center">
  <a href="https://github.com/Proxyy587/meetsash/releases/latest/download/Sash.dmg"><b>Download Sash</b></a>
  &nbsp;·&nbsp;
  <a href="https://proxyy587.github.io/meetsash/">Website</a>
  &nbsp;·&nbsp;
  <a href="https://proxyy587.github.io/meetsash/compare">Compare</a>
  &nbsp;·&nbsp;
  <a href="docs/shortcuts.md">Shortcuts</a>
  &nbsp;·&nbsp;
  <a href="docs/configuration.md">Settings file</a>
  &nbsp;·&nbsp;
  <a href="docs/cli.md">Command line</a>
</p>

Your windows sit side by side on one long strip that slides under the screen. Open another window and it lands beside the one you are using. Nothing else shrinks to make room.

<p align="center">
  <a href="https://proxyy587.github.io/meetsash/">
    <img src="web/public/media/hero.webp" alt="Three real Mac windows side by side on a Sash strip, with more past the edge of the screen" width="880">
  </a>
  <br>
  <a href="https://proxyy587.github.io/meetsash/">Watch it move</a>
</p>

macOS 14 or later. One app for Apple silicon and Intel. MIT licensed.

## What it does

- **One strip per display and Space.** Mission Control keeps working as usual.
- **Your widths stay yours.** Step through ¼, ⅓, ½, ⅔, ¾ and full, or drag an edge to any size.
- **Stacks and tabs.** Put windows above each other in a column, or turn the column into tabs.
- **Instant layouts.** Lay out two to six windows at once, then go back to the strip with your order and widths intact.
- **Slide by hand.** Hold ⌥ and scroll with two fingers. Drag a title bar to reorder.
- **Floating windows.** Dialogs and fixed-size windows float by themselves. You can float any other window too.
- **Every shortcut can change.** Pick one of four styles, or record your own.
- **A plain settings file.** Edits apply when you save, and the Settings window keeps your comments.
- **Scriptable.** Use `sashctl` in a terminal or `sash://` links anywhere.
- **A clean exit.** Turn Sash off or quit it, and your windows go back to where they were.

## Install

1. [Download Sash.dmg](https://github.com/Proxyy587/meetsash/releases/latest/download/Sash.dmg), open it, and drag Sash to Applications.
2. Open Sash. macOS will block it the first time. See below.
3. Turn Sash on under Accessibility when it asks. It starts by itself.

Turn off Stage Manager and quit other window managers first. **Settings > Mac setup** checks this for you.

### Why macOS blocks it, and what to do

Sash is not notarised. Apple only notarises apps from paid developer accounts, and this is a free project. So macOS says it cannot check the app.

1. Close the warning. Choose Done, not Move to Trash.
2. Open **System Settings > Privacy & Security** and scroll down to Security.
3. Next to the message about Sash, choose **Open Anyway**, then confirm.

You only do this once for each version you install. If you would rather not, you can [build Sash yourself](#build-from-source).

### Updating

macOS ties the Accessibility permission to the exact build. After installing a new version, remove Sash from the Accessibility list and add it again.

## Main shortcuts

| Keys | Action |
| --- | --- |
| ⌃⌥ ← → | Focus the previous or next column |
| ⌃⌥ ↑ ↓ | Focus up or down in a stack |
| ⌃⌥⇧ ← → | Move the column |
| ⌃⌥ 1 to 9 | Jump to a column |
| ⌃⌥ R | Next width |
| ⌃⌥ F | Full width, and back |
| ⌃⌥ S, ⌃⌥⇧ S | Stack into the left column, unstack |
| ⌃⌥ T | Turn a stack into tabs |
| ⌃⌥ Space | Float a window, or return it |
| ⌃⌘ 2 to 6 | Lay out that many windows at once |
| ⌃⌘ \ | Back to the strip |

⌃ is Control, ⌥ is Option, ⇧ is Shift and ⌘ is Command.

[See every shortcut in all four styles.](docs/shortcuts.md) Change any of them in **Settings > Shortcuts**.

## Light on your Mac

| | |
| --- | --- |
| Download | 1.9 MB |
| App | 3.5 MB |
| Memory | about 43 MB |
| CPU when idle | 0% |
| CPU while sliding nonstop | about 3 to 6% |

Measured on one M4 Mac with a 60 Hz display. Your numbers will vary.

Sash is native Swift with no dependencies.

## Privacy

- Sash makes no network connections. There is no account, no tracking and no update check.
- It needs one permission, Accessibility, to see and move windows. System Integrity Protection stays on.
- Shortcuts use system hot keys, so your typing never passes through Sash.
- Window positions and column order are saved on your Mac, so Sash can put things back. Window titles are not saved.

## Automate it

```sh
sashctl focus east
sashctl width 0.5
sashctl layout 2+1
sashctl list                          # every strip, as JSON
open "sash://focus?direction=east"
```

Install the command from **Settings > General**. The [command line guide](docs/cli.md) covers the rest.

## Build from source

You need the Command Line Tools with Swift 6 or later. Xcode is not required. If you do not have the tools yet, run `xcode-select --install`.

```sh
git clone https://github.com/Proxyy587/meetsash.git
cd meetsash
scripts/test.sh              # unit tests
scripts/package.sh --quick   # build/Sash.app for this Mac
scripts/package.sh           # universal build/Sash.app and build/Sash.dmg
```

After each rebuild, remove Sash from the Accessibility list and add it again. Signing with your own Developer ID avoids that. Set `SASH_SIGN_IDENTITY` to its name before running `scripts/package.sh`.

## Not tested yet

Sash is new. These parts are written but nobody has tried them on real hardware:

- Intel Macs
- A second display
- Three- and four-finger trackpad swipes, which are off by default

If you have any of these, [a short report](https://github.com/Proxyy587/meetsash/issues/new/choose) helps a lot, even if everything works.

Sash also uses a few private macOS calls to identify windows and Spaces and to focus a single window. A macOS update could change them. They also rule out the Mac App Store.

## Contributing

Bug reports, fixes and ideas are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md) and [how Sash works](docs/how-it-works.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## Thanks

Sash was inspired by scrolling window managers such as [niri](https://github.com/niri-wm/niri) and [PaperWM](https://github.com/paperwm/PaperWM).

## Licence

[MIT](LICENSE). Use it, change it, share it.
