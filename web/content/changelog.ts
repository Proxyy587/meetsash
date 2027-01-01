import type { Release } from "./types";

export const releases: Release[] = [
  {
    version: "1.2.2",
    date: "2027-01-01",
    title: "No more empty places",
    fixed: [
      "When an app hides or closes a window but stays open, its place in the row goes away too. Thank you to [0ruuid](https://github.com/0ruuid), who found the cause.",
    ],
    notes: [
      "Sash has its own licence now, the [Sash License](https://github.com/Proxyy587/meetsash/blob/main/LICENSE). It stays free, also at work, and the code stays public to read. Nobody may sell it, share copies of it, or use its code or design in another product.",
    ],
  },
  {
    version: "1.2.1",
    date: "2026-12-28",
    title: "Put things where you want them",
    added: [
      { icon: "station", text: "**Drag to the top.** Take a window to the top of the screen, drop it on a layout, and the others fill in around it. ⌃⌥ Return does the same from the keyboard." },
      { icon: "stack", text: "**Drop it anywhere.** Drop a window on the middle of another to share its place as tabs, or lower down to stack it. A light shows where it will land." },
      { icon: "map", text: "**The map.** ⌃⌥ M shows every window on every display and desktop. Type a few letters to find one, or drag it to another row." },
      { icon: "saved", text: "**Setups.** Save a row under a name, and open it again with one key. Apps that are closed start by themselves." },
      { icon: "aside", text: "**Slide it all aside.** ⌃⌥ D clears the screen so you can see the desktop. Press it again and everything returns." },
      { icon: "display", text: "**More than one display.** Go to the next display with ⌃⌥ G, or drag windows across. Unplug a display and plug it back in, and its row comes back as it was." },
    ],
    improved: [
      { icon: "keys", text: "**Type sooner.** In apps that answer quickly, the next window takes your typing right after the shortcut, not after the slide. [See the numbers](/benchmarks)." },
      { icon: "check", text: "**Quieter on screen.** The mini-map, tabs and layouts now sit on plain frosted glass, in light and dark." },
    ],
    fixed: [
      "Windows no longer jump to another display while you rearrange displays in System Settings.",
      "Sending a floating window to the next display now works, and it keeps its size.",
      "A shortcut you chose yourself always wins over a new one that uses the same keys.",
    ],
    notes: [
      "Second displays are tested with a virtual one on one Mac, not yet with a real monitor.",
      "A setup saves window titles on your Mac, so Sash can tell two windows of one app apart. Nothing else saves them.",
      "Still not tested on real hardware: Intel Macs, and three- or four-finger swipes.",
    ],
  },
  {
    version: "1.2.0",
    date: "2026-12-28",
    title: "Updates by itself",
    added: [
      { icon: "download", text: "**Updates by itself.** Sash looks for a new version once a day and puts it in place when it quits. You can turn this off in Settings." },
      { icon: "check", text: "**Keeps its permission.** From this version on, an update no longer makes you allow Sash again." },
      { icon: "chat", text: "**Send feedback.** Report a problem or share an idea without leaving Sash. It is on the menu-bar board, in Settings and in About." },
      { icon: "picture", text: "**Show what you mean.** Choose, drop or paste up to three pictures. Sash makes them smaller and leaves out where they were taken." },
      { icon: "private", text: "**You decide what goes.** An email address is optional, and you can leave out your Mac's details. The window shows everything it sends." },
      { icon: "terminal", text: "**From the terminal.** `sashctl feedback` opens the same window." },
    ],
    fixed: ["⌘C, ⌘V, ⌘A and ⌘Z now work in the text fields of Sash's own windows."],
    notes: [
      "Sash now goes online for two things: looking for updates, and sending your feedback when you press Send. There is still no account and no tracking.",
      "Updating to this one: drag the new Sash to Applications, then remove Sash from the Accessibility list and add it again. This is the last time.",
      "Still not tested on real hardware: Intel Macs, a second display, and three- or four-finger swipes.",
    ],
  },
  {
    version: "1.1.1",
    date: "2026-12-27",
    title: "Smoother sliding",
    improved: [
      { icon: "slide", text: "**No more freezing.** One busy app no longer stops the row. The other windows keep moving, and the busy one catches up." },
      { icon: "display", text: "**On time.** A slide that hits a hiccup still ends on time, instead of finishing in slow motion." },
      { icon: "keys", text: "**Quicker off the mark.** Windows start moving right away when you press a shortcut." },
      { icon: "widths", text: "**Wider without the jump.** A window that grows near the edge of the screen fills in as it slides." },
    ],
    notes: [
      "Updating: drag the new Sash to Applications, then remove Sash from the Accessibility list and add it again. macOS asks for this after each update.",
      "A very busy app can trail its neighbours a little during a slide. It lines up again when it lands.",
      "Still not tested on real hardware: Intel Macs, a second display, and three- or four-finger swipes.",
    ],
  },
  {
    version: "1.1.0",
    date: "2026-12-26",
    title: "A new look",
    added: [
      { icon: "display", text: "**Day and dusk.** The app now looks like this website. Light mode is the day sky, and dark mode is dusk." },
      { icon: "board", text: "**Windows on the line.** The menu-bar board shows your open windows as cabins. Click one to go to its window." },
      { icon: "widths", text: "**Settings you can see.** Layout, Focus and Gestures have a small Mac that follows each change you make." },
      { icon: "open", text: "**A warm welcome.** The first screen explains the one permission, then shows three shortcuts to start with." },
      { icon: "slide", text: "**A new mini-map.** The row appears as cabins on a cable while you move along it." },
      { icon: "layouts", text: "**Our own icons.** Every icon in the app is drawn for Sash, the same as the ones here." },
      { icon: "download", text: "**Drag it in.** The download opens to a painted window that shows where to drag Sash." },
    ],
    notes: [
      "Updating: drag the new Sash to Applications, then remove Sash from the Accessibility list and add it again. macOS asks for this after each update.",
      "The download grew from 1.9 MB to 3.1 MB, for the pictures and the font.",
      "Still not tested on real hardware: Intel Macs, a second display, and three- or four-finger swipes.",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12-25",
    title: "The first public release",
    added: [
      { icon: "display", text: "**A strip for each display and Space.** Windows sit side by side, and a new one never shrinks the others." },
      { icon: "widths", text: "**Your own widths.** Step through six sizes, match every column to one width, or drag an edge." },
      { icon: "stack", text: "**Stacks and tabs.** Put windows above each other in a column, or show the column as tabs." },
      { icon: "layouts", text: "**Seven layouts.** Two to six windows at once, with one key to go back to the strip." },
      { icon: "slide", text: "**Smoother sliding.** Windows move together as a row, and focus changes hands once the row has landed." },
      { icon: "back", text: "**Your windows back when you quit.** Turn Sash off or quit it, and windows return to where they were." },
      { icon: "float", text: "**Floating windows.** Dialogs and fixed-size windows float by themselves, and you can set a rule for any app." },
      { icon: "keys", text: "**Four shortcut styles.** You can also record your own. [See every shortcut](/shortcuts)." },
      { icon: "touch", text: "**Slide by hand.** Hold ⌥ and scroll with two fingers." },
      { icon: "board", text: "**A menu-bar board.** There is also a focus border, dimming and a mini-map." },
      { icon: "file", text: "**A plain settings file.** Changes apply when you save, and the Settings window keeps your comments." },
      { icon: "terminal", text: "**Automation.** Use `sashctl` in a terminal and `sash://` links anywhere." },
    ],
    fixed: [
      "Locking the Mac or letting it sleep no longer disturbs the strip. Sash holds everything still until the screen is back.",
    ],
    notes: [
      "Needs macOS 14 or later. One app for Apple silicon and Intel.",
      "Sash is not notarised, so macOS blocks it the first time you open it. [The guide shows how to allow it](/guide).",
      "Not tested on real hardware yet: Intel Macs, a second display, and three- or four-finger swipes. The swipes are off by default.",
    ],
  },
];
