import Link from "next/link";

/** Inline markup in content files: **bold**, [label](href) and `code`. */
export function Inline({ text }: { text: string }) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    if (part.startsWith("**")) return <strong key={i} className="font-semibold text-ink"><Inline text={part.slice(2, -2)} /></strong>;
    if (part.startsWith("`")) return <code key={i} className="rounded-key bg-tint px-1.5 py-0.5 font-mono text-[0.86em] text-ink">{part.slice(1, -1)}</code>;
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) return link[2].startsWith("/") || link[2].startsWith("#") ? <Link key={i} href={link[2]} className="link">{link[1]}</Link> : <a key={i} href={link[2]} className="link">{link[1]}</a>;
    return part;
  });
}
