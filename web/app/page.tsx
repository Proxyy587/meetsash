import type { Metadata } from "next";
import Link from "next/link";
import { type Answer, Answers } from "@/components/answers";
import { Badges } from "@/components/badges";
import { Download, Source } from "@/components/button";
import { FeedbackButton } from "@/components/feedback";
import { Glyph } from "@/components/glyph";
import { Install } from "@/components/install";
import { OneMore } from "@/components/one-more";
import { Ropeway } from "@/components/ropeway";
import { Speed } from "@/components/speed";
import { Story } from "@/components/story";
import { WhatsNew } from "@/components/whats-new";
import { apps, releases } from "@/lib/content";
import { date } from "@/lib/date";
import { type Media, picture } from "@/lib/media";
import { DOCS, ISSUES, SITE } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: `${SITE}/` } };

const WINDOWS = ["safari", "textedit", "terminal", "preview"] as const;
const ANSWERS: Answer[] = [
  { q: "Is it really free?", paint: "red", riders: ["cat", null, "man", null], a: "Yes. No paid version, no trial, no account. The source is public under the MIT licence." },
  { q: "Does it collect anything?", paint: "cream", riders: [null, "hat", null, "kid"], a: `The app does not. It goes online to look for updates, which you can turn off, and to send feedback when you press Send. This website counts visits, [without cookies](${DOCS}/stats.md).` },
  { q: "What if I quit?", paint: "blue", riders: ["man", null, null, "cat"], a: "Your windows go back to where Sash first found them. Your apps stay open." },
  { q: "Why does macOS warn me?", paint: "gold", riders: [null, "man", "kid", null], a: "Apple only notarises apps from paid developer accounts, and Sash does not have one. You allow it once, and later versions arrive by themselves." },
  { q: "Is my Mac still protected?", paint: "green", riders: ["kid", null, "hat", null], a: "Yes. System Integrity Protection stays on. Sash asks for one permission, Accessibility." },
  { q: "Does it work with two displays?", paint: "red", riders: [null, "cat", null, "man"], a: `Yes. Each display has its own row, and you can drag windows across. Unplug one, and its row comes back when you plug it in again. So far we have tested this with a virtual display, so [tell us how yours goes](${ISSUES}).` },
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
        <OneMore />
        <p className="mx-auto mt-12 max-w-[min(56ch,100%-40px)] text-balance">Other apps slide too. <Link href="/compare" className="link">Compare all {apps.length} apps</Link>, with a source for every fact.</p>
      </section>

      <section id="speed" className="section overflow-x-clip pt-4! text-center">
        <h2 className="title-section">Switch windows. Type <em>right away.</em></h2>
        <p className="lead mx-auto mt-4 mb-10 max-w-[min(52ch,100%-40px)]">If you typed right after the shortcut, your first letters used to land in the old window. Now they go where you meant.</p>
        <Speed />
        <p className="mt-9"><Link href="/benchmarks" className="link">See every number</Link></p>
      </section>

      <section data-nav="install" className="section overflow-x-clip pt-4! text-center">
        <div>
          <h2 className="title-section">Three steps and it <em>runs</em></h2>
          <p className="lead mx-auto mt-4 max-w-[min(50ch,100%-40px)]">A 3.8 MB download for macOS 14 or later. On our M4 Mac it used 12 MB of memory until we opened its own windows, 46 MB after, and next to no processor time while idle.</p>
          <Install />
          <p className="mt-10 flex flex-wrap justify-center gap-3"><Download /><Link href="/guide" className="btn-quiet"><Glyph name="book" size={21} className="-ml-1" />Read the user guide</Link></p>
        </div>
      </section>

      <section id="new" data-nav="new" className="section overflow-x-clip text-center">
        <div className="mx-auto w-[min(1160px,100%-24px)]">
          <h2 className="title-section">New in <em>{latest.version}</em></h2>
          <p className="lead mt-3">{latest.title}, <time dateTime={latest.date}>{date(latest.date)}</time></p>
          <WhatsNew items={latest.added ?? latest.improved ?? []} />
          <p className="mt-8"><Link href="/changelog" className="link">Read the full changelog</Link></p>
        </div>
      </section>

      <section data-nav="faq" className="overflow-x-clip pt-2 pb-16 md:pb-20">
        <h2 className="title-section text-center">Before you <em>ask</em></h2>
        <Answers items={ANSWERS} />
        <p className="mt-14 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-[17px]">Something else on your mind?<FeedbackButton className="btn-quiet btn-small"><Glyph name="chat" size={19} className="-ml-0.5" />Send feedback</FeedbackButton></p>
        <Badges className="mt-12" />
      </section>
    </main>
  );
}
