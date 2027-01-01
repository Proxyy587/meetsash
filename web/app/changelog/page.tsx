import type { Metadata } from "next";
import { Contents } from "@/components/contents";
import { Inline } from "@/components/inline";
import { PageHead } from "@/components/page-head";
import { releases } from "@/lib/content";
import { date } from "@/lib/date";
import { RELEASES, SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Changelog", description: "What changed in each version of Sash.", alternates: { canonical: `${SITE}/changelog` } };

/** Laid out like the user guide: plain text, one section for each version. */
export default function Changelog() {
  return (
    <main id="main" className="shell pt-20 pb-28 md:pt-24">
      <PageHead title="Changelog">What changed in each version of Sash. The newest one is on the <a href={RELEASES} className="link">releases page</a>.</PageHead>
      <div className="mt-14 grid gap-x-10 gap-y-10 lg:grid-cols-[1fr_minmax(0,660px)_1fr]">
        <Contents items={releases.map(r => ({ id: `v${r.version}`, text: r.version }))} />
        <article className="prose w-full min-w-0 max-lg:mx-auto max-lg:max-w-[660px]">
          {releases.map(r => (
            <section key={r.version} aria-labelledby={`v${r.version}`}>
              <h2 id={`v${r.version}`}>{r.version}</h2>
              <p className="mt-1.5! text-[16px] text-quiet">{r.title}, <time dateTime={r.date}>{date(r.date)}</time></p>
              {([["New", r.added?.map(a => a.text)], ["Improved", r.improved?.map(a => a.text)], ["Fixed", r.fixed], ["Good to know", r.notes]] as const).map(([name, items]) => items && items.length > 0 && (
                <div key={name}><h3>{name}</h3><ul>{items.map(t => <li key={t}><Inline text={t} /></li>)}</ul></div>
              ))}
            </section>
          ))}
        </article>
      </div>
    </main>
  );
}
