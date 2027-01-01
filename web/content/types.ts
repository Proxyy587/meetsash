import type { GlyphName } from "@/components/glyph";

export type Model = "scrolling" | "tiling" | "snapping" | "tiling + scrolling";
export interface App {
  slug: string; name: string; model: Model; price: string; free: boolean; license: string; openSource: boolean;
  /** What happens to other windows when a new one opens. One short sentence. */
  onOpen: string;
  sip: string; spaces: string; setup: string; macos: string; chips: string;
  stars?: number; release?: string; releaseDate?: string;
  /** Said fairly: one thing it does better than Sash, and one reason to choose Sash instead. */
  bestFor: string; versusSash: string;
  site: string; sources: string[]; ours?: boolean;
}
export type Block =
  | { type: "p"; text: string } | { type: "h2"; text: string; id: string } | { type: "list"; items: string[]; ordered?: boolean }
  | { type: "keys"; rows: { keys: string[]; does: string }[] }
  | { type: "table"; head: string[]; rows: string[][] } | { type: "note"; text: string }
  | { type: "app-table"; slugs: string[] | "all" };
/** Inline markup in text: **bold**, [label](href), and `code` only. */
export interface Guide { slug: string; title: string; summary: string; group: "Compare" | "Learn" | "Use"; updated: string; blocks: Block[]; faq?: { q: string; a: string }[] }
export interface Release { version: string; date: string; title: string; added?: { icon: GlyphName; text: string }[]; improved?: { icon: GlyphName; text: string }[]; fixed?: string[]; notes?: string[] }
