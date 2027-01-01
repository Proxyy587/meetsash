"use client";
import { useEffect, useState } from "react";

/** The list of headings beside an article. The one you are reading is marked. */
export function Contents({ items }: { items: { id: string; text: string }[] }) {
  const [at, setAt] = useState(items[0]?.id);
  useEffect(() => {
    const seen = new IntersectionObserver(list => { const first = list.find(e => e.isIntersecting); if (first) setAt(first.target.id); }, { rootMargin: "-100px 0px -65% 0px" });
    items.forEach(i => { const h = document.getElementById(i.id); if (h) seen.observe(h); });
    return () => seen.disconnect();
  }, [items]);
  const list = (
    <ol className="grid gap-0.5 border-l border-line text-[15px] leading-snug">
      {items.map(i => <li key={i.id}><a href={`#${i.id}`} aria-current={i.id === at ? "true" : undefined} className={`-ml-px block border-l-2 py-1.5 pl-4 transition-colors ${i.id === at ? "border-accent text-ink" : "border-transparent text-quiet hover:text-ink"}`}>{i.text}</a></li>)}
    </ol>
  );
  return (
    <>
      <nav aria-label="On this page" className="sticky top-28 hidden max-h-[calc(100dvh-9rem)] overflow-y-auto lg:block">{list}</nav>
      <details className="fold mx-auto max-w-[680px] rounded-control bg-white px-4 shadow-[0_0_0_1px_rgb(16_19_26/0.09)] lg:hidden"><summary className="list-none py-3 font-medium text-ink">On this page</summary><nav aria-label="On this page" className="pb-4">{list}</nav></details>
    </>
  );
}
