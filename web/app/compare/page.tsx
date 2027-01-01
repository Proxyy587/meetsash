import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/page-head";
import { CompareBoard } from "@/components/compare-board";
import { checked } from "@/content/apps";
import { apps, guidePath, guides } from "@/lib/content";
import { date } from "@/lib/date";
import { ISSUES, SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Mac window managers compared",
  description: `${apps.length} window managers for Mac side by side: what happens when a window opens, price, macOS version, and System Integrity Protection, with sources.`,
  alternates: { canonical: `${SITE}/compare` },
};

export default function Compare() {
  const more = guides.filter(g => g.group === "Compare");
  return (
    <main id="main" className="overflow-x-clip pt-12 pb-28 md:pt-14"><div className="shell">
      <PageHead title={<>{apps.length} apps, <em>three ways</em></>}>Scrolling, tiling or snapping. We make Sash, so we have a side. The facts come from each app’s own pages, read on {date(checked)}. We have not run the others.</PageHead>
      <div className="mt-8"><CompareBoard apps={apps} /></div>
      <p className="mx-auto mt-10 max-w-[62ch] text-center text-[15.5px] text-balance">“Not stated” means we did not find it in those sources. Something wrong or out of date? <a href={ISSUES} className="link">Tell us</a> and we will fix it.</p>
      <p className="mx-auto mt-3 max-w-[62ch] text-center text-[14.5px] text-balance text-quiet">The scrolling row began with PaperWM and niri on Linux. Ribbon was some of our inspiration too.</p>
      {more.length > 0 && <>
        <h2 className="heading mt-16 text-center">Read the longer comparisons</h2>
        <ul className="mt-4 grid gap-2 text-center">{more.map(g => <li key={g.slug}><Link href={guidePath(g)} className="link">{g.title}</Link></li>)}</ul>
      </>}
    </div></main>
  );
}
