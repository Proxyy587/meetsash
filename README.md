<p align="center">
  <a href="https://www.meetsash.site/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="brand/logo-dark.svg">
      <img src="brand/logo-light.svg" alt="Sash" height="72">
    </picture>
  </a>
</p>

<p align="center">
  <b>Your Mac windows, side by side.</b><br>
  Sash is a free app that lines up your open windows in one row. Slide to the one you need, instead of digging through a pile.
</p>

<p align="center">
  <a href="https://github.com/Proxyy587/meetsash/releases/latest/download/Sash.dmg"><b>Download Sash</b></a>
  &nbsp;·&nbsp;
  <a href="https://www.meetsash.site/">Website</a>
  &nbsp;·&nbsp;
  <a href="https://www.meetsash.site/compare">Compare</a>
  &nbsp;·&nbsp;
  <a href="docs/shortcuts.md">Shortcuts</a>
  &nbsp;·&nbsp;
  <a href="docs/configuration.md">Settings file</a>
  &nbsp;·&nbsp;
  <a href="docs/cli.md">Command line</a>
</p>

Your windows sit side by side on one long strip that slides under the screen. Open another and it joins the row next to the current one, while the rest keep their size.

<p align="center">
  <a href="https://www.meetsash.site/">
    <img src="web/public/media/hero.webp" alt="Three real Mac windows side by side on a Sash strip, with more past the edge of the screen" width="880">
  </a>
  <br>
  <a href="https://www.meetsash.site/">Watch it move</a>
</p>

macOS 14 or later. One app for Apple silicon and Intel. Free to use, at home and at work.

## What it does

- **One strip per display and Space.** Mission Control keeps working as usual.
- **Your widths stay yours.** Step through ¼, ⅓, ½, ⅔, ¾ and full, or drag an edge to any size.
- **Stacks and tabs.** Put windows above each other in a column, or turn the column into tabs.
- **Instant layouts.** Lay out two to six windows at once, then go back to the strip with your order and widths intact.
- **Drag to place.** Drop a window beside another, on it to share as tabs, or under it to stack. Take it to the top of the screen to pick a layout.
- **A map of everything.** See every window on every display and desktop, and find one by typing.
- **Setups.** Save a row under a name and open it with one key, closed apps included.
- **More than one display.** Each has its own row. Unplug one and plug it back in, and its row returns as it was.
- **Slide by hand.** Hold ⌥ and scroll with two fingers.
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

You only do this once. Later versions arrive by themselves. If you would rather not, you can [build Sash yourself](#build-from-source).

### Updating

Sash updates itself. It looks on GitHub once a day, and a new version goes in when Sash quits, or when you choose **Update** on the board. You can turn this off in **Settings > General**.

Versions before 1.2.0 cannot do this. Download the new one by hand, then remove Sash from the Accessibility list and add it again. You only do that once.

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
| ⌃⌥ Return | Choose a layout for this window |
| ⌃⌥ M | Open the map |
| ⌃⌥ D | Slide everything aside, and back |
| ⌃⌥ G, ⌃⌥ N | Go to the next display, send the window there |
| ⌃⌥⇧ 1 to 9 | Open a saved setup |

⌃ is Control, ⌥ is Option, ⇧ is Shift and ⌘ is Command.

[See every shortcut in all four styles.](docs/shortcuts.md) Change any of them in **Settings > Shortcuts**.

## Light on your Mac

| | |
| --- | --- |
| Download | 3.8 MB |
| App | 6.2 MB |
| Memory | about 12 MB, and 46 MB once you have opened Settings and the map |
| CPU when idle | 0% |
| CPU while sliding nonstop | about 5% |
| Time until you can type in the next window | about 12 ms in apps that answer quickly |

Measured on one M4 Mac with a 60 Hz display. Your numbers will vary. [All the numbers, and how to measure them yourself](docs/benchmarks.md).

Sash is native Swift with no dependencies.

## Privacy

- Sash goes online for two things. Once a day it asks GitHub for the newest version, which you can turn off. When you press Send in the feedback window, it sends what that window shows: your message, and the pictures, email address and setup line if you include them. There is no account and no tracking.
- It needs one permission, Accessibility, to see and move windows. System Integrity Protection stays on.
- Shortcuts use system hot keys, so your typing never passes through Sash.
- Window positions and column order are saved on your Mac, so Sash can put things back. Window titles are saved only in the setups you make, to tell two windows of one app apart.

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

After each rebuild, remove Sash from the Accessibility list and add it again. Signing with a certificate of your own avoids that. Set `SASH_SIGN_IDENTITY` to its name before running `scripts/package.sh`. A copy you build yourself tells you about new versions but does not replace itself.

## Not tested yet

Sash is new. These parts are written but nobody has tried them on real hardware:

- Intel Macs
- A real second monitor. Plugging in, unplugging and rearranging pass on a virtual one
- Three- and four-finger trackpad swipes, which are off by default

If you have any of these, [a short report](https://github.com/Proxyy587/meetsash/issues/new/choose) helps a lot, even if everything works.

Sash also uses a few private macOS calls to identify windows and Spaces and to focus a single window. A macOS update could change them. They also rule out the Mac App Store.

## Contributing

Bug reports, fixes and ideas are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md) and [how Sash works](docs/how-it-works.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## Thanks

The idea of a scrolling row comes from [PaperWM](https://github.com/paperwm/PaperWM) and [niri](https://github.com/niri-wm/niri). Sash also took some inspiration from [Ribbon](https://meetribbon.app). It is a separate project with its own code.

Thank you to [0ruuid](https://github.com/0ruuid), who found out why some windows left an empty place in the row, and how to solve it.

## Licence

Sash is free to use and its code is public to read, under the [Sash License](LICENSE). It is built on [PolyForm Strict](https://polyformproject.org/licenses/strict/1.0.0), and it is not an open source licence.

| You may | You may not, without asking |
| --- | --- |
| Use Sash on any Mac, also for work | Sell Sash, or anything made from it |
| Read all of the code | Publish or share copies or changed versions, even for free |
| Change it for yourself | Use its code, artwork or design in another product |
| Fork it to send a pull request | Have an AI tool make a copy to publish |
| Show it in reviews and videos | Use the Sash name or logo as your own |

The table is a summary. The [full text](LICENSE) is what counts. Work by other people is listed in [THIRD-PARTY.md](THIRD-PARTY.md).
