# Changelog

What changed in each version of Sash. Version numbers follow [Semantic Versioning](https://semver.org).

## 1.2.2

A fix, and a new licence. If you have 1.2.0 or 1.2.1, this version arrives by itself.

- When an app hides or closes a window but stays open, its place in the row goes away too. Thank you to [0ruuid](https://github.com/0ruuid), who found the cause
- Sash has its own licence now, the [Sash License](LICENSE). It stays free, also at work, and the code stays public to read. Nobody may sell it, share copies of it, or use its code or design in another product

## 1.2.1

Put things where you want them. If you have 1.2.0, this version arrives by itself.

- Drag a window to the top of the screen and drop it on a layout. The others fill in around it. ⌃⌥ Return does the same from the keyboard
- Drop a window on the middle of another to share its place as tabs, or lower down to stack it. A light shows where it will land
- The map (⌃⌥ M) shows every window on every display and desktop. Type to find one, or drag it to another row
- Setups save a row under a name and open it again with ⌃⌥⇧ 1 to 9. Apps that are closed start by themselves
- ⌃⌥ D slides everything aside so you can see the desktop, and back
- ⌃⌥ G goes to the next display. Windows can be dragged across, and floating windows can be sent over too
- Unplug a display and plug it back in, and its row comes back in the same order with the same widths
- `sashctl` has new commands: `focus display`, `map`, `station`, `tuck` and `setup`
- Type sooner. In apps that answer quickly, the next window takes your typing right after the shortcut, not after the slide. [The numbers](docs/benchmarks.md)
- The mini-map, tabs and layouts now sit on plain frosted glass
- Windows no longer jump to another display while you rearrange displays
- Shortcuts you chose yourself win over new ones that use the same keys
- Second displays are tested with a virtual one, not yet with a real monitor

## 1.2.0

Sash now updates itself, and you can send feedback from the app. To get this version, drag the new Sash to Applications, then remove Sash from the Accessibility list and add it again. This is the last time.

- Sash looks for a new version once a day and puts it in place when it quits. Turn it off in Settings, or with `auto_update`
- Updates keep the Accessibility permission
- Send feedback from the menu-bar board, Settings or About, with up to three pictures. An email address and your Mac's details are optional
- `sashctl feedback` opens the same window
- ⌘C, ⌘V, ⌘A and ⌘Z now work in the text fields of Sash's own windows
- Sash now goes online for two things: looking for updates, and sending your feedback when you press Send. There is still no account and no tracking

## 1.1.1

Smoother sliding. Update by dragging the new Sash to Applications, then remove Sash from the Accessibility list and add it again.

- One busy app no longer freezes the row. The other windows keep moving, and the busy one catches up
- A slide that hits a hiccup still ends on time, instead of finishing in slow motion
- Windows start moving right away when you press a shortcut
- A window that gets wider near the edge of the screen fills in as it slides, instead of jumping to its full size at the end
- A very busy app can trail its neighbours a little during a slide. It lines up again when it lands

## 1.1.0

A new look. Update by dragging the new Sash to Applications, then remove Sash from the Accessibility list and add it again.

- A new look that matches the website: a painted sky, cabins on a cable, icons drawn for Sash and Newsreader headings. Light mode is day, dark mode is dusk
- The board shows your open windows as cabins. Click one to go to its window
- Layout, Focus and Gestures settings have a small Mac that follows each change
- A new first-run screen, which also shows three shortcuts once Sash is on
- The mini-map shows the row as cabins
- A drawn window for the disk image
- The download grew from 1.9 MB to 3.1 MB, for the pictures and the font

## 1.0.0

The first public release.

- A scrolling strip of windows for each display and Space
- Widths you can step through, set, match or drag
- Stacks and tabs within a column
- Seven layouts for two to six windows, with a way back to the strip
- Floating windows, and rules for each app
- Four shortcut styles, and custom shortcuts
- ⌥ scrolling to slide the strip, with optional three- and four-finger swipes
- A menu-bar board, focus border, dimming and mini-map
- A settings file that applies when you save it
- `sashctl` and `sash://` links

Not tested on real hardware yet: Intel Macs, a second display, and finger swipes.
