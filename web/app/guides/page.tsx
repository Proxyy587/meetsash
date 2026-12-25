import { SITE } from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon } from "@phosphor-icons/react/ssr";
import { PageHead } from "@/components/page-head";
import { guidePath, guides } from "@/lib/content";

export const metadata: Metadata = { title: "Guides to window managers on Mac", description: "Short, plain guides to scrolling, tiling and snapping windows on a Mac, and how to get the most from Sash.", alternates: { canonical: `${SITE}/guides` } };

const GROUPS = [["Learn", "How the different kinds work"], ["Compare", "Which one fits you"], ["Use", "Getting more from Sash"]] as const;

export default function Guides() {
  return (
    <main id="main" className="shell pt-20 pb-28 md:pt-24">
      <PageHead title={<>Guides to <em>windows</em></>}>Short answers about windows on a Mac. New to Sash? Start with the <Link href="/guide" className="link">user guide</Link>.</PageHead>
      <div className="mx-auto mt-14 grid max-w-[980px] gap-14">
        {GROUPS.map(([group, about]) => {
          const list = guides.filter(g => g.group === group);
          return list.length > 0 && (
            <section key={group}>
              <h2 className="heading text-center">{about}</h2>
              <ul className="mt-5 grid gap-4 md:grid-cols-6">
                {list.map((g, i) => (
                  <li key={g.slug} className={`md:col-span-3 ${list.length % 2 && i === list.length - 1 ? "md:col-start-3" : ""}`}>
                    <Link href={guidePath(g)} className="group block h-full rounded-panel bg-white px-7 py-6 shadow-[0_0_0_1px_rgb(16_19_26/0.07)] transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-0.5 hover:shadow-panel active:translate-y-0">
                      <h3 className="flex items-start justify-between gap-4 text-[18px] leading-snug font-semibold tracking-[-0.015em]">{g.title}<ArrowRightIcon aria-hidden weight="bold" className="mt-1 size-4 shrink-0 text-quiet transition-transform duration-300 ease-spring group-hover:translate-x-1 group-hover:text-deep" /></h3>
                      <p className="mt-1.5 max-w-[52ch] text-[15.5px] leading-normal">{g.summary}</p>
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
