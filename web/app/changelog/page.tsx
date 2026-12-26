import type { Metadata } from "next";
import { PageHead } from "@/components/page-head";
import { Glyph } from "@/components/glyph";
import { Inline } from "@/components/inline";
import { releases } from "@/lib/content";
import { date } from "@/lib/date";
import { RELEASES, SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Changelog", description: "What changed in each version of Sash.", alternates: { canonical: `${SITE}/changelog` } };

export default function Changelog() {
  return (
    <main id="main" className="shell pt-20 pb-28 md:pt-24">
      <PageHead title={<>What is <em>new</em></>}>What changed in each version of Sash. Every build is on the <a href={RELEASES} className="link">releases page</a>.</PageHead>
      <ol className="mx-auto mt-14 grid max-w-[920px] gap-20">
        {releases.map(r => (
          <li key={r.version} id={`v${r.version}`} className="scroll-mt-28">
            <div className="text-center">
              <p className="font-display text-[clamp(64px,8vw,104px)] leading-none tracking-[-0.045em] text-ink">{r.version}</p>
              <h2 className="heading mt-3">{r.title}</h2>
              <time dateTime={r.date} className="mt-1 block text-[15px] text-quiet">{date(r.date)}</time>
            </div>
            <div className="mt-10 grid gap-10 rounded-panel bg-white p-7 shadow-panel sm:p-10">
              {r.added && (
                <section>
                  <h3 className="font-display text-[26px] tracking-[-0.02em] text-ink">New</h3>
                  <ul className="mt-5 grid gap-x-12 gap-y-6 text-[16px] md:grid-cols-2">{r.added.map(({ icon, text }) => <li key={text} className="group flex gap-4"><Glyph name={icon} size={28} weight={1.5} className="mt-0.5 text-ink" /><span><Inline text={text} /></span></li>)}</ul>
                </section>
              )}
              {([["Fixed", r.fixed], ["Good to know", r.notes]] as const).map(([name, items]) => items && items.length > 0 && (
                <section key={name}>
                  <h3 className="font-display text-[26px] tracking-[-0.02em] text-ink">{name}</h3>
                  <ul className={`mt-3 grid gap-x-12 gap-y-3 text-[16px] ${items.length > 3 ? "md:grid-cols-2" : ""}`}>{items.map((t, i) => <li key={i}><Inline text={t} /></li>)}</ul>
                </section>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </main>
  );
}
