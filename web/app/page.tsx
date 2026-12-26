import type { Metadata } from "next";
import Link from "next/link";
import { Download, Source } from "@/components/button";
import { Faq } from "@/components/faq";
import { FilmStrip, type Film } from "@/components/film-strip";
import { HeadToHead } from "@/components/head-to-head";
import { Ropeway } from "@/components/ropeway";
import { TryStrip } from "@/components/try-strip";
import { apps } from "@/lib/content";
import { type Media, clip, picture } from "@/lib/media";
import { ISSUES, SITE, asset } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: `${SITE}/` } };

const WINDOWS = ["safari", "textedit", "terminal", "preview"] as const;
const RIVALS = ["ribbon", "omniwm", "aerospace", "yabai", "amethyst", "rectangle"];
const STEPS = [
  ["Drag Sash to Applications", "Open Sash.dmg and drop the app in the folder. Quit other window managers and turn off Stage Manager."],
  ["Choose Open Anyway", "Sash is not notarised, so macOS blocks it once. Allow it in System Settings, under Privacy & Security."],
  ["Turn on Accessibility", "macOS asks for this before any app can move windows. Sash starts by itself once it is on."],
];

const FILMS: Omit<Film, "clip">[] = [
  { id: "hero", name: "Slide", text: "Windows keep their order, so you always know which way to go.", keys: [["ctrl", "alt", "left"], ["ctrl", "alt", "right"]] },
  { id: "widths", name: "Widths", text: "Give an article room to read, then hand the space back.", keys: [["ctrl", "alt", "r"], ["ctrl", "alt", "f"]] },
  { id: "stack", name: "Stacks", text: "Keep two small windows together without using more of the row.", keys: [["ctrl", "alt", "s"], ["ctrl", "alt", "t"]] },
  { id: "layouts", name: "Layouts", text: "Compare a few windows at once, then go back to the row as you left it.", keys: [["ctrl", "cmd", "2"], ["ctrl", "cmd", "4"], ["ctrl", "cmd", "\\"]] },
];

const FAQ = [
  { q: "Is it really free?", a: "Yes. There is no paid version, no trial and no account. The source is public under the MIT licence." },
  { q: "Why does macOS warn me about it?", a: "Apple only notarises apps from paid developer accounts, and Sash does not have one. You allow it once for each version you install, or build it yourself from the source." },
  { q: "Does it turn off System Integrity Protection?", a: "No. It stays on, and Sash never asks you to change it." },
  { q: "What happens to my windows when I quit?", a: "They go back to where Sash first found them. Your apps stay open." },
  { q: "Does Sash collect anything?", a: "No. It makes no network connections, so there is no tracking and no update check. Window positions are saved on your Mac only." },
  { q: "Does it work on Intel Macs and second displays?", a: `It is built for both, but neither has been tested on real hardware yet. If you have one, [tell us how it goes](${ISSUES}).` },
  { q: "What do I need?", a: "macOS 14 or later, with Stage Manager turned off. Sash asks for one permission, Accessibility, so that it can see and move windows." },
];

export default function Home() {
  const shots = Object.fromEntries(WINDOWS.map(w => [w, picture(`win-${w}.webp`, [1440, 1000])])) as Record<(typeof WINDOWS)[number], Media>;

  return (
    <main id="main">
      <section className="relative isolate -mt-[74px] h-svh max-h-[1100px] min-h-[640px] text-center text-white">
        <Ropeway scene="day" controls fade="h-[17%] to-page" />
        <div className="shell pointer-events-none relative pt-[clamp(108px,15svh,150px)] [&_a]:pointer-events-auto">
          <h1 className="title-display mx-auto w-fit text-white">Room for every <em>window</em></h1>
          <p className="lead mx-auto mt-4 w-fit max-w-[36em] md:mt-5">Sash puts your Mac windows on one line that slides. Open another and nothing shrinks.</p>
          <p className="mx-auto mt-6 flex w-fit flex-wrap justify-center gap-3 md:mt-8"><Download className="btn-light max-sm:px-5" /><Source className="btn-clear max-sm:px-5" /></p>
        </div>
      </section>

      <section id="features" data-nav="features" className="pt-[clamp(48px,6vw,88px)] pb-[clamp(68px,8vw,116px)]">
        <div className="shell mb-10 text-center md:mb-12">
          <h2 className="title-section">Now on a real <em>Mac</em></h2>
          <p className="lead mx-auto mt-4 max-w-[46ch]">Recorded with real windows. This row works like Sash does, so slide it.</p>
        </div>
        <FilmStrip films={FILMS.map(f => ({ ...f, clip: clip(f.id) }))} />
      </section>

      <div data-nav="try"><TryStrip shots={shots} /></div>

      <section data-nav="compare" className="section overflow-x-clip">
        <div className="shell text-center">
          <h2 className="title-section">Sash or something <em>else</em></h2>
          <p className="lead mx-auto mt-4 max-w-[52ch]">We make Sash, so we have a side. The full comparison links every fact to its source.</p>
          <HeadToHead ours={apps.find(a => a.ours)!} rivals={RIVALS.flatMap(s => apps.filter(a => a.slug === s))} />
          <p className="mt-9"><Link href="/compare" className="btn-quiet">Compare all {apps.length} apps</Link></p>
        </div>
      </section>

      <section data-nav="install" className="section bg-tint text-center">
        <div className="shell">
          <h2 className="title-section">Three steps and it <em>runs</em></h2>
          <p className="lead mx-auto mt-4 max-w-[52ch]">A 1.9 MB download with no account and no tracking. It used 43 MB of memory on our M4 Mac, and no processor time while idle.</p>
          <ol className="mx-auto mt-12 grid gap-x-10 gap-y-10 md:grid-cols-3">
            {STEPS.map(([t, d], i) => (
              <li key={t}>
                <span aria-hidden className="mx-auto grid size-11 place-items-center rounded-full bg-white font-display text-[22px] text-ink shadow-[0_0_0_1px_rgb(16_19_26/0.08)]">{i + 1}</span>
                <h3 className="heading mt-4">{t}</h3><p className="mx-auto mt-1.5 max-w-[34ch] text-[16px] leading-normal text-balance">{d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 flex flex-wrap justify-center gap-3"><Download /><Link href="/guide" className="btn-quiet">Read the user guide</Link></p>
        </div>
      </section>

      <section data-nav="faq" className="section">
        <div className="mx-auto w-[min(720px,100%-40px)]">
          <h2 className="title-section mb-8 text-center">Before you <em>ask</em></h2>
          <Faq items={FAQ} />
        </div>
      </section>
    </main>
  );
}
