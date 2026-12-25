import { SITE } from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon } from "@phosphor-icons/react/ssr";
import { guidePath, guides } from "@/lib/content";

export const metadata: Metadata = { title: "Guides to window managers on Mac", description: "Short, plain guides to scrolling, tiling and snapping windows on a Mac, and how to get the most from Sash.", alternates: { canonical: `${SITE}/guides` } };

const GROUPS = [["Learn", "How the different kinds work"], ["Compare", "Which one fits you"], ["Use", "Getting more from Sash"]] as const;

export default function Guides() {
  return (
    <main id="main" className="shell pt-20 pb-28 md:pt-24">
      <h1 className="title">Guides</h1>
      <p className="lead mt-5 max-w-[52ch]">Plain answers about windows on a Mac. New to Sash? Start with the <Link href="/guide" className="link">user guide</Link>.</p>
      <div className="mt-16 grid gap-16">
        {GROUPS.map(([group, about]) => {
          const list = guides.filter(g => g.group === group);
          return list.length > 0 && (
            <section key={group} className="grid gap-x-12 gap-y-4 lg:grid-cols-[280px_1fr]">
              <h2 className="heading">{about}</h2>
              <ul className="grid gap-x-10 md:grid-cols-2">
                {list.map(g => (
                  <li key={g.slug}>
                    <Link href={guidePath(g)} className="group block border-t border-line py-5">
                      <h3 className="flex items-start justify-between gap-4 text-[18px] leading-snug font-semibold tracking-[-0.015em]">{g.title}<ArrowRightIcon aria-hidden weight="bold" className="mt-1 size-4 shrink-0 text-quiet transition-transform duration-300 ease-out group-hover:translate-x-1 group-hover:text-deep" /></h3>
                      <p className="mt-1.5 max-w-[48ch] text-[15.5px] leading-normal">{g.summary}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </main>
  );
}
