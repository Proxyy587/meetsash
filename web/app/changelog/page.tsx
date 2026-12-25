import type { Metadata } from "next";
import { Inline } from "@/components/inline";
import { releases } from "@/lib/content";
import { date } from "@/lib/date";
import { RELEASES, SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Changelog", description: "What changed in each version of Sash.", alternates: { canonical: `${SITE}/changelog` } };

export default function Changelog() {
  return (
    <main id="main" className="shell pt-20 pb-28 md:pt-24">
      <h1 className="title">Changelog</h1>
      <p className="lead mt-5 max-w-[52ch]">What changed in each version of Sash. Every build is on the <a href={RELEASES} className="link">releases page</a>.</p>
      <ol className="mt-16">
        {releases.map(r => (
          <li key={r.version} id={`v${r.version}`} className="group grid scroll-mt-28 gap-x-12 md:grid-cols-[200px_1fr]">
            <div className="pb-4 md:sticky md:top-28 md:self-start">
              <p className="text-[40px] leading-none font-semibold tracking-[-0.045em] text-ink">{r.version}</p>
              <time dateTime={r.date} className="mt-2 block text-[15px] text-quiet">{date(r.date)}</time>
            </div>
            <div className="relative border-line pb-20 group-last:pb-0 md:border-l md:pl-12">
              <span aria-hidden className="absolute top-3 -left-[5px] hidden size-[9px] rounded-full bg-accent ring-4 ring-page md:block" />
              <h2 className="text-[27px] leading-tight font-semibold tracking-[-0.03em]">{r.title}</h2>
              {([["New", r.added], ["Fixed", r.fixed], ["Good to know", r.notes]] as const).map(([name, items]) => items && items.length > 0 && (
                <section key={name} className="mt-9">
                  <h3 className="heading">{name}</h3>
                  <ul className={`mt-3 grid gap-x-12 gap-y-3 ${items.length > 5 ? "lg:grid-cols-2" : ""}`}>{items.map((t, i) => <li key={i} className="max-w-[60ch]"><Inline text={t} /></li>)}</ul>
                </section>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </main>
  );
}
