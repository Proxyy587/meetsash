import type { Block } from "@/content/types";
import { apps } from "@/lib/content";
import { code } from "@/lib/shortcuts";
import { AppTable } from "./app-table";
import { Inline } from "./inline";

const NAMES: Record<string, string> = { "⌃": "Control", "⌥": "Option", "⇧": "Shift", "⌘": "Command", "←": "Left Arrow", "→": "Right Arrow", "↑": "Up Arrow", "↓": "Down Arrow", "\\": "Backslash" };
const KEYS: Record<string, string> = { "⌃": "Control", "⌥": "Alt", "⇧": "Shift", "⌘": "Meta", "←": "ArrowLeft", "→": "ArrowRight", "↑": "ArrowUp", "↓": "ArrowDown", Space: "Space" };
const Cap = ({ k }: { k: string }) => <kbd data-key={KEYS[k] ?? code(k.toLowerCase())} className="cap"><span aria-hidden={k in NAMES}>{k}</span>{k in NAMES && <span className="sr-only">{NAMES[k]}</span>}</kbd>;

export function Blocks({ blocks }: { blocks: Block[] }) {
  return blocks.map((b, i) => {
    switch (b.type) {
      case "h2": return <h2 key={i} id={b.id} className="mt-14 scroll-mt-28 font-display text-[32px] leading-[1.15] tracking-[-0.02em] first:mt-0">{b.text}</h2>;
      case "p": return <p key={i} className="mt-4"><Inline text={b.text} /></p>;
      case "list": { const L = b.ordered ? "ol" : "ul"; return <L key={i} className={`mt-4 grid gap-2 pl-6 marker:text-quiet ${b.ordered ? "list-decimal" : "list-disc"}`}>{b.items.map((t, n) => <li key={n} className="pl-1"><Inline text={t} /></li>)}</L>; }
      case "note": return <p key={i} className="mt-6 rounded-control bg-tint px-5 py-4 text-[16px] text-ink"><Inline text={b.text} /></p>;
      case "keys": return <dl key={i} className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-[max-content_1fr]">{b.rows.map((r, n) => <div key={n} className="contents"><dt className="flex flex-wrap items-center gap-1 max-sm:mt-2">{r.keys.map((k, m) => <Cap key={m} k={k} />)}</dt><dd><Inline text={r.does} /></dd></div>)}</dl>;
      case "table": return (
        <div key={i} tabIndex={0} role="group" aria-label={b.head.join(", ")} className="mt-6 overflow-x-auto">
          <table className={`w-full border-collapse text-left text-[15px] leading-snug max-sm:text-[14px] ${b.head.length > 3 ? "min-w-[560px]" : ""}`}>
            <thead><tr>{b.head.map((h, n) => <th key={n} scope="col" className="pr-5 pb-2.5 last:pr-0 font-medium text-quiet">{h}</th>)}</tr></thead>
            <tbody>{b.rows.map((r, n) => <tr key={n} className="border-t border-line">{r.map((c, m) => m ? <td key={m} className="py-3 pr-5 align-top last:pr-0"><Inline text={c} /></td> : <th key={m} scope="row" className="py-3 pr-5 align-top font-semibold max-sm:pr-3 text-ink"><Inline text={c} /></th>)}</tr>)}</tbody>
          </table>
        </div>
      );
      case "app-table": { const list = b.slugs === "all" ? apps : b.slugs.flatMap(s => apps.filter(a => a.slug === s)); return <div key={i} className="mt-8 xl:-mx-10"><AppTable apps={list} label="Window managers compared" /></div>; }
    }
  });
}
