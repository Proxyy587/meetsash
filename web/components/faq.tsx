import { PlusIcon } from "@phosphor-icons/react/ssr";
import { Inline } from "./inline";

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="divide-y divide-line">
      {items.map(({ q, a }) => (
        <details key={q} className="fold group">
          <summary className="heading flex list-none items-center justify-between gap-6 py-5 text-ink">{q}<PlusIcon aria-hidden weight="bold" className="size-4 shrink-0 text-quiet transition-transform duration-300 group-open:rotate-45" /></summary>
          <p className="max-w-[64ch] pb-6"><Inline text={a} /></p>
        </details>
      ))}
    </div>
  );
}
