"use client";
import { PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Inline } from "./inline";

/** Questions that open smoothly in every browser. */
export function Faq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="divide-y divide-line">
      {items.map(({ q, a }, i) => {
        const on = open === i;
        return (
          <div key={q}>
            <h3><button type="button" aria-expanded={on} aria-controls={`answer-${i}`} onClick={() => setOpen(on ? null : i)} className="group heading my-1.5 flex w-full items-center justify-between gap-6 rounded-control py-3.5 text-left text-ink">
              {q}<span className="grid size-8 shrink-0 place-items-center rounded-full bg-tint transition-[background-color,transform] duration-300 ease-spring group-hover:scale-110 group-hover:bg-[#dbe1ea]"><PlusIcon aria-hidden weight="bold" size={14} className={`transition-transform duration-[450ms] ease-spring ${on ? "rotate-45" : ""}`} /></span>
            </button></h3>
            <div id={`answer-${i}`} role="region" aria-label={q} inert={!on} data-fold className={`grid transition-[grid-template-rows,opacity] duration-[420ms] ease-out ${on ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"}`}>
              <div className="overflow-hidden"><p className={`max-w-[64ch] pb-6 transition-transform duration-[420ms] ease-out ${on ? "" : "-translate-y-2"}`}><Inline text={a} /></p></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
