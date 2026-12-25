import type { Metadata } from "next";
import Link from "next/link";
import { Download, Source } from "@/components/button";
import { Chapters, type Chapter } from "@/components/chapters";
import { Faq } from "@/components/faq";
import { HeroFilm } from "@/components/hero-film";
import { OpenLab } from "@/components/open-lab";
import { HeadToHead } from "@/components/head-to-head";
import { Meadow } from "@/components/meadow";
import { TryStrip } from "@/components/try-strip";
import { Tune } from "@/components/tune";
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

const CHAPTERS: Omit<Chapter, "clip">[] = [
  { id: "slide", name: "Slide", text: "Windows keep their order, so you learn where each one is.", keys: [{ keys: ["ctrl", "alt", "left"], does: "Goes to the window on the left" }, { keys: ["ctrl", "alt", "right"], does: "Goes to the window on the right" }, { keys: ["ctrl", "alt", "1"], does: "Jumps straight to the first column" }] },
  { id: "widths", name: "Widths", text: "Give an article room to read, then hand the space back.", keys: [{ keys: ["ctrl", "alt", "r"], does: "Steps to the next width" }, { keys: ["ctrl", "alt", "f"], does: "Fills the screen, then goes back" }, { keys: ["ctrl", "alt", "b"], does: "Gives every column this width" }] },
  { id: "stack", name: "Stacks", text: "Keep two small windows together without using more of the row.", keys: [{ keys: ["ctrl", "alt", "s"], does: "Puts this window under the one on its left" }, { keys: ["ctrl", "alt", "t"], does: "Turns the stack into tabs" }, { keys: ["ctrl", "alt", "shift", "s"], does: "Takes the window out again" }] },
  { id: "layouts", name: "Layouts", text: "Compare a few windows side by side, then pick up where you left off.", keys: [{ keys: ["ctrl", "cmd", "2"], does: "Two side by side" }, { keys: ["ctrl", "cmd", "4"], does: "Four at once" }, { keys: ["ctrl", "cmd", "\\"], does: "Goes back to the strip, with your widths as they were" }] },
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
      <section className="relative isolate -mt-[74px] h-svh max-h-[1100px] min-h-[620px] overflow-hidden bg-[#a9cbea] text-center">
        <Meadow />
        <div className="shell pointer-events-none relative pt-[clamp(112px,16.5vh,150px)] *:pointer-events-auto md:pt-[clamp(150px,21vh,230px)]">
          <h1 className="title-display mx-auto w-fit">Room for every <em>window.</em></h1>
          <p className="lead mx-auto mt-[18px] w-fit max-w-[33em] text-[#232936] md:mt-6">Your Mac windows sit on one long strip. Open another and nothing shrinks.</p>
          <p className="mx-auto mt-7 flex w-fit flex-wrap justify-center gap-3 md:mt-9"><Download className="max-sm:px-5" /><Source className="max-sm:px-5" /></p>
          <p className="mx-auto mt-5 w-fit text-[14px] text-[#2d3442]">Free and open source. macOS 14 or later.</p>
        </div>
      </section>

      <section className="shell relative -mt-[clamp(56px,11.5svh,112px)]"><HeroFilm clip={clip("hero", [1920, 1200])} /></section>

      <div id="features" data-nav="features">
        <OpenLab shots={shots} />
        <section className="shell pb-[clamp(68px,8vw,116px)]">
          <h2 className="title-section text-center">See it on a <em>real</em> desktop.</h2>
          <p className="lead mx-auto mt-4 max-w-[48ch] text-center">Recorded on a Mac with real windows. Drag a bar to go through it at your own pace.</p>
          <Chapters chapters={CHAPTERS.map(c => ({ ...c, clip: clip(c.id) }))} />
        </section>
      </div>

      <div data-nav="try"><TryStrip shots={shots} /></div>

      <Tune shots={shots} />

      <section data-nav="compare" className="section overflow-x-clip">
        <div className="shell text-center">
          <h2 className="title-section">Head to <em>head</em>.</h2>
          <p className="lead mx-auto mt-4 max-w-[52ch]">We make Sash, so check the sources. Every fact links to one in the full comparison.</p>
          <HeadToHead ours={apps.find(a => a.ours)!} rivals={RIVALS.flatMap(s => apps.filter(a => a.slug === s))} />
          <p className="mt-9"><Link href="/compare" className="btn-quiet">Compare all {apps.length} apps</Link></p>
        </div>
      </section>

      <section data-nav="install" className="section bg-tint text-center">
        <div className="shell">
          <h2 className="title-section">Free and <em>open</em>.</h2>
          <p className="lead mx-auto mt-4 max-w-[46ch]">No paid version, no account and no tracking. Read the code, change it, or share it.</p>
          <p className="mt-8 flex flex-wrap justify-center gap-3"><Download className="max-sm:px-5" /><Source className="max-sm:px-5" /></p>
          <dl className="mx-auto mt-14 grid max-w-[760px] grid-cols-3 gap-4">
            {[["1.9 MB", "download"], ["43 MB", "of memory"], ["0%", "CPU when idle"]].map(([n, t]) => <div key={t} className="flex flex-col-reverse gap-1"><dt className="text-[15px]">{t}</dt><dd className="font-display text-[clamp(32px,5vw,60px)] leading-none tracking-[-0.035em] text-ink">{n}</dd></div>)}
          </dl>
          <p className="mt-4 text-[14px] text-quiet">Measured on one M4 Mac. Yours will vary.</p>
          <ol className="mx-auto mt-16 grid gap-x-10 gap-y-10 md:grid-cols-3">
            {STEPS.map(([t, d], i) => (
              <li key={t}>
                <span aria-hidden className="mx-auto grid size-11 place-items-center rounded-full bg-white font-display text-[22px] text-ink shadow-[0_0_0_1px_rgb(16_19_26/0.08)]">{i + 1}</span>
                <h3 className="heading mt-4">{t}</h3><p className="mx-auto mt-1.5 max-w-[34ch] text-[16px] leading-normal text-balance">{d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-9"><Link href="/guide" className="link">Read the user guide</Link></p>
        </div>
      </section>

      <section data-nav="faq" className="section">
        <div className="mx-auto w-[min(720px,100%-40px)]">
          <h2 className="title-section mb-8 text-center">Good <em>questions</em>.</h2>
          <Faq items={FAQ} />
        </div>
      </section>
    </main>
  );
}
