import type { Metadata } from "next";
import Link from "next/link";
import { Download, Source } from "@/components/button";
import { Glyph, type GlyphName } from "@/components/glyph";
import { Inline } from "@/components/inline";
import { Install } from "@/components/install";
import { OneMore } from "@/components/one-more";
import { Ropeway } from "@/components/ropeway";
import { Story } from "@/components/story";
import { WhatsNew } from "@/components/whats-new";
import { apps, releases } from "@/lib/content";
import { date } from "@/lib/date";
import { type Media, picture } from "@/lib/media";
import { ISSUES, SITE } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: `${SITE}/` } };

const WINDOWS = ["safari", "textedit", "terminal", "preview"] as const;
const ANSWERS: { glyph: GlyphName; q: string; a: string }[] = [
  { glyph: "zero", q: "Is it really free?", a: "Yes. No paid version, no trial, no account. The source is public under the MIT licence." },
  { glyph: "private", q: "Does it collect anything?", a: "No. It makes no network connections. Window positions are saved on your Mac only." },
  { glyph: "back", q: "What if I quit?", a: "Your windows go back to where Sash first found them. Your apps stay open." },
  { glyph: "notice", q: "Why does macOS warn me?", a: "Apple only notarises apps from paid developer accounts, and Sash does not have one. You allow each version once, or build it yourself." },
  { glyph: "safe", q: "Is my Mac still protected?", a: "Yes. System Integrity Protection stays on. Sash asks for one permission, Accessibility." },
  { glyph: "chip", q: "Intel and second displays?", a: `Built for both, but not tested on real hardware yet. If you have one, [tell us how it goes](${ISSUES}).` },
];

export default function Home() {
  const latest = releases[0];
  const shots = Object.fromEntries(WINDOWS.map(w => [w, picture(`win-${w}.webp`, [1440, 1000])])) as Record<(typeof WINDOWS)[number], Media>;

  return (
    <main id="main">
      <section className="relative isolate -mt-[74px] h-svh max-h-[1100px] min-h-[640px] text-center text-white">
        <Ropeway scene="day" alone fade="h-[14%] to-page" />
        <div className="shell pointer-events-none relative pt-[clamp(108px,15svh,150px)] [&_a]:pointer-events-auto">
          <h1 className="title-display mx-auto w-fit text-white">Your Mac windows, <em>side by side</em></h1>
          <p className="lead mx-auto mt-4 w-fit max-w-[35em] md:mt-5">Sash is a free app that lines up your open windows in one row. Slide to the one you need, instead of digging through a pile.</p>
          <p className="mx-auto mt-6 flex w-fit flex-wrap justify-center gap-3 md:mt-8"><Download className="btn-light max-sm:px-5" /><Source className="btn-clear max-sm:px-5" /></p>
        </div>
      </section>

      <Story shots={shots} />

      <section data-nav="compare" className="section overflow-x-clip text-center">
        <div className="shell">
          <OneMore />
          <p className="mx-auto mt-12 max-w-[56ch] text-balance">Other apps slide too. Ribbon does, from $17. <Link href="/compare" className="link">Compare all {apps.length} apps</Link>, with a source for every fact.</p>
        </div>
      </section>

      <section data-nav="install" className="section bg-tint text-center">
        <div className="shell">
          <h2 className="title-section">Three steps and it <em>runs</em></h2>
          <p className="lead mx-auto mt-4 max-w-[50ch]">A 1.9 MB download for macOS 14 or later. It used 43 MB of memory on our M4 Mac, and no processor time while idle.</p>
          <Install />
          <p className="mt-10 flex flex-wrap justify-center gap-3"><Download /><Link href="/guide" className="btn-quiet"><Glyph name="book" size={21} className="-ml-1" />Read the user guide</Link></p>
        </div>
      </section>

      <section id="new" data-nav="new" className="section text-center">
        <div className="mx-auto w-[min(1240px,100%-32px)]">
          <h2 className="title-section">New in <em>{latest.version}</em></h2>
          <p className="lead mt-3">{latest.title}, <time dateTime={latest.date}>{date(latest.date)}</time></p>
          <WhatsNew items={latest.added ?? []} />
          <p className="mt-8"><Link href="/changelog" className="link">Read the full changelog</Link></p>
        </div>
      </section>

      <section data-nav="faq" className="section border-t border-line">
        <div className="shell">
          <h2 className="title-section text-center">Before you <em>ask</em></h2>
          <dl className="mt-12 grid gap-x-12 gap-y-12 text-center sm:grid-cols-2 lg:grid-cols-3">
            {ANSWERS.map(({ glyph, q, a }) => (
              <div key={q} className="group">
                <dt className="heading text-ink"><Glyph name={glyph} size={36} weight={1.4} className="mx-auto mb-3.5" />{q}</dt>
                <dd className="mx-auto mt-1.5 max-w-[34ch] text-[16.5px] leading-normal text-balance"><Inline text={a} /></dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </main>
  );
}
