// The same table as ShortcutAction.all in Sources/SashCore/Command.swift.
export type Mod = "ctrl" | "alt" | "shift" | "cmd";
export type StyleId = "arrows" | "vim" | "option" | "command-option";
export interface Chord { mods: Mod[]; key: string }
export interface Action { id: string; title: string; section: string; chord: (style: StyleId) => Chord }

export const STYLES: { id: StyleId; name: string; about: string }[] = [
  { id: "arrows", name: "Arrows", about: "Control and Option with the arrow keys. This is how Sash starts." },
  { id: "vim", name: "Vim", about: "Control and Option with H J K L in place of the arrows." },
  { id: "option", name: "Option", about: "Option alone. It takes over word jumps and special characters." },
  { id: "command-option", name: "Command-Option", about: "Command and Option with the arrow keys." },
];

const BASE: Record<StyleId, Mod[]> = { arrows: ["ctrl", "alt"], vim: ["ctrl", "alt"], option: ["alt"], "command-option": ["alt", "cmd"] };
const ORDER: Mod[] = ["ctrl", "alt", "shift", "cmd"];

const on = (section: string, id: string, title: string, key: string, more: { shift?: boolean; vim?: string } = {}): Action => ({
  id, title, section,
  chord: style => ({ mods: ORDER.filter(m => BASE[style].includes(m) || (more.shift && m === "shift")), key: style === "vim" ? more.vim ?? key : key }),
});
const layout = (id: string, title: string, key: string): Action => ({ id, title, section: "Layouts", chord: () => ({ mods: ["ctrl", "cmd"], key }) });

export const ACTIONS: Action[] = [
  on("Focus", "focus-left", "Focus previous column", "left", { vim: "h" }),
  on("Focus", "focus-right", "Focus next column", "right", { vim: "l" }),
  on("Focus", "focus-up", "Focus up in a stack", "up", { vim: "k" }),
  on("Focus", "focus-down", "Focus down in a stack", "down", { vim: "j" }),
  on("Focus", "focus-first", "Focus first column", "["),
  on("Focus", "focus-last", "Focus last column", "]"),
  on("Focus", "focus-display", "Go to the next display", "g"),
  on("Focus", "map", "Open the map", "m"),
  ...Array.from({ length: 9 }, (_, i) => on("Focus", `jump-${i + 1}`, `Focus column ${i + 1}`, `${i + 1}`)),
  on("Arrange", "move-left", "Move column left", "left", { shift: true, vim: "h" }),
  on("Arrange", "move-right", "Move column right", "right", { shift: true, vim: "l" }),
  on("Arrange", "move-up", "Move up in a stack", "up", { shift: true, vim: "k" }),
  on("Arrange", "move-down", "Move down in a stack", "down", { shift: true, vim: "j" }),
  on("Arrange", "stack", "Stack into the column on the left", "s"),
  on("Arrange", "unstack", "Unstack", "s", { shift: true }),
  on("Arrange", "tabs", "Turn a stack into tabs", "t"),
  on("Arrange", "equalize", "Even out a stack", "0"),
  on("Arrange", "center", "Centre the column", "c"),
  on("Arrange", "float", "Float or return a window", "space"),
  on("Arrange", "raise-floating", "Bring floating windows forward", "'"),
  on("Arrange", "next-display", "Send to the next display", "n"),
  on("Arrange", "tuck", "Slide everything aside, and back", "d"),
  on("Width", "cycle-width", "Next width", "r"),
  on("Width", "cycle-width-back", "Previous width", "r", { shift: true }),
  on("Width", "full-width", "Full width, and back", "f"),
  on("Width", "match-widths", "Match all columns to this width", "b"),
  layout("layout-2", "Two side by side", "2"),
  layout("layout-3", "Three in a row", "3"),
  layout("layout-2+1", "Stack on the left, one tall", "left"),
  layout("layout-1+2", "One tall, stack on the right", "right"),
  layout("layout-4", "Four", "4"),
  layout("layout-5", "Five", "5"),
  layout("layout-6", "Six", "6"),
  on("Layouts", "station", "Choose a layout for this window", "return"),
  layout("layout-strip", "Back to the strip", "\\"),
  ...Array.from({ length: 9 }, (_, i) => on("Setups", `setup-${i + 1}`, `Open setup ${i + 1}`, `${i + 1}`, { shift: true })),
];
export const SECTIONS = ["Focus", "Arrange", "Width", "Layouts", "Setups"];

const CAPS: Record<string, string> = { ctrl: "⌃", alt: "⌥", shift: "⇧", cmd: "⌘", left: "←", right: "→", up: "↑", down: "↓", space: "Space", tab: "⇥", return: "↩" };
const WORDS: Record<string, string> = {
  ctrl: "Control", alt: "Option", shift: "Shift", cmd: "Command", left: "Left Arrow", right: "Right Arrow", up: "Up Arrow", down: "Down Arrow",
  space: "Space", tab: "Tab", return: "Return", "[": "Left Bracket", "]": "Right Bracket", "\\": "Backslash", "'": "Apostrophe",
};
export const cap = (key: string) => CAPS[key] ?? key.toUpperCase();
export const word = (key: string) => WORDS[key] ?? key.toUpperCase();
export const spoken = (keys: string[]) => keys.map(word).join(" ");
export const keysOf = (c: Chord): string[] => [...c.mods, c.key];

const CODES: Record<string, string> = { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", space: "Space", return: "Enter", "[": "BracketLeft", "]": "BracketRight", "\\": "Backslash", "'": "Quote" };
/** The physical key, as KeyboardEvent.code names it on a US keyboard. */
export const code = (key: string) => CODES[key] ?? (/^\d$/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`);
