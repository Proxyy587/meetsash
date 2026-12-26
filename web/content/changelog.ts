import type { Release } from "./types";

export const releases: Release[] = [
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
