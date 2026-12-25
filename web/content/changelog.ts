import type { Release } from "./types";

export const releases: Release[] = [
  {
    version: "1.0.0",
    date: "2026-12-25",
    title: "The first public release",
    added: [
      "**A strip for each display and Space.** Windows sit side by side, and a new one never shrinks the others.",
      "**Your own widths.** Step through six sizes, match every column to one width, or drag an edge.",
      "**Stacks and tabs.** Put windows above each other in a column, or show the column as tabs.",
      "**Seven layouts** for two to six windows at once, with one key to go back to the strip.",
      "**Smoother sliding.** Windows move together as a row, and focus changes hands once the row has landed.",
      "**Your windows back when you quit.** Turn Sash off or quit it, and windows return to where they were.",
      "**Floating windows.** Dialogs and fixed-size windows float by themselves, and you can set a rule for any app.",
      "**Four shortcut styles**, or record your own. [See every shortcut](/shortcuts).",
      "**Slide by hand.** Hold ⌥ and scroll with two fingers.",
      "**A menu-bar board**, a focus border, dimming and a mini-map.",
      "**A plain settings file** that applies when you save it, and a Settings window that keeps your comments.",
      "**Automation** with `sashctl` in a terminal and `sash://` links anywhere.",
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
