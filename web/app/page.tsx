import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon } from "@phosphor-icons/react/ssr";
import { AppTable } from "@/components/app-table";
import { Download, Source } from "@/components/button";
import { Chapters, type Chapter } from "@/components/chapters";
import { Faq } from "@/components/faq";
import { HeroFilm } from "@/components/hero-film";
import { Models } from "@/components/models";
import { Reveal } from "@/components/motion";
import { TryStrip } from "@/components/try-strip";
import { apps } from "@/lib/content";
import { clip, picture } from "@/lib/media";
import { ISSUES, SITE, asset } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: `${SITE}/` } };

const WINDOWS: [string, string][] = [["win-safari.webp", "Safari"], ["win-textedit.webp", "TextEdit"], ["win-terminal.webp", "Terminal"], ["win-preview.webp", "Preview"]];
const SHORT = ["sash", "ribbon", "omniwm", "aerospace", "yabai", "amethyst", "rectangle"];

const CHAPTERS: Omit<Chapter, "clip">[] = [
  { id: "slide", name: "Slide", text: "Windows keep their order, so you learn where each one is." },
  { id: "widths", name: "Widths", text: "Give an article room to read, then hand the space back." },
  { id: "stack", name: "Stacks and tabs", text: "Keep two small windows together without using more of the row." },
  { id: "layouts", name: "Layouts", text: "Compare a few windows side by side, then pick up where you left off." },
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

const like = (model: string, n: number) => { const names = apps.filter(a => a.model === model && !a.ours && a.name.split(" ").length === 1).slice(0, n).map(a => a.name); return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join(); };

export default function Home() {
  const shots = WINDOWS.map(([file]) => picture(file, [1440, 1000])), names = WINDOWS.map(([, name]) => name);
  const board = picture("board.webp", [1042, 532]), settings = picture("settings.webp", [1560, 1160]);
  const sized = (height: number) => WINDOWS.map(([file]) => picture(`small/${file.replace(".webp", `-${height}.webp`)}`, [height, height]));

  return (
    <main id="main">
      {/* The meadow is one picture in two layers. The film stands between them, and its lower edge sits at four fifths of the picture. */}
      <section className="relative -mt-14 grid grid-rows-[4fr_1fr] overflow-hidden bg-[#8db9f2]">
        <Meadow />
        <div className="shell relative pt-[122px] md:pt-[134px]">
          <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[1fr_340px] lg:items-end">
            <h1 className="display">Open another window. <span className="md:block">Nothing shrinks.</span></h1>
            <div>
              <p className="lead text-ink">Sash is a free window manager for Mac. Your windows sit on one long strip that slides under the screen.</p>
              <p className="mt-5 flex gap-3"><Download /><Source /></p>
            </div>
          </div>
          <div className="mt-9 md:mt-11"><HeroFilm clip={clip("hero", [1920, 1200])} /></div>
        </div>
        <Meadow front />
      </section>

      <section id="features" className="section overflow-x-clip">
        <div className="shell">
          <h2 className="title">What happens when you open a window</h2>
          <Models shots={sized(860)} small={sized(400)} names={names} wallpaper={asset("/scene/dusk.webp")} like={{ snapping: `Like ${like("snapping", 2)}.`, tiling: `Like ${like("tiling", 3)}.` }} />
        </div>
      </section>

      <section className="pb-[clamp(64px,7.6vw,108px)]">
        <div className="shell">
          <Reveal>
            <h2 className="title">See it on a real desktop</h2>
            <p className="lead mt-4 max-w-[52ch]">Recorded on a Mac with real windows. Pick a chapter, or let it run.</p>
          </Reveal>
          <Chapters chapters={CHAPTERS.map(c => ({ ...c, clip: clip(c.id) }))} />
        </div>
      </section>

      <section className="bg-tint py-[clamp(64px,6.4vw,92px)]">
        <div className="shell text-center">
          <h2 className="title">Try the strip</h2>
          <p className="lead mx-auto mt-4 max-w-[60ch]">This page is the screen. Drag the row<span className="pointer-coarse:hidden">, click a window, or use the arrow keys.</span><span className="hidden pointer-coarse:inline"> or tap a window.</span></p>
        </div>
        <TryStrip shots={shots} names={names} />
      </section>

      <section className="section">
        <div className="shell">
          <div className="grid gap-x-14 gap-y-14 lg:grid-cols-[5fr_7fr] lg:items-end">
            <div className="flex h-full flex-col justify-between gap-12">
              <h2 className="title">Small enough to forget, easy to change</h2>
              <Reveal>
                <Shot shot={board} alt="The Sash board, with widths and layouts to choose from" />
                <h3 className="heading mt-6">A board in the menu bar</h3>
                <p className="mt-1.5 max-w-[44ch]">Pick a width or a layout with the mouse, and see which apps will fill it.</p>
              </Reveal>
            </div>
            <Reveal delay={0.08}>
              <Shot shot={settings} alt="The Sash settings window" />
              <h3 className="heading mt-6">Settings you can read</h3>
              <p className="mt-1.5 max-w-[62ch]">Change any shortcut, gap or app rule. It is all kept in one text file, and edits apply when you save it.</p>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="pb-[clamp(64px,7.6vw,108px)]">
        <div className="shell">
          <h2 className="title max-w-[20ch]">How it compares</h2>
          <p className="lead mt-4 max-w-[56ch]">We make Sash, so check the sources. The full comparison links to them and says what each app does better.</p>
          <div className="mt-10"><AppTable apps={SHORT.flatMap(s => apps.filter(a => a.slug === s))} label="Sash and six other window managers" /></div>
          <Link href="/compare" className="link mt-8 inline-flex items-center gap-2">Compare all {apps.length} <ArrowRightIcon aria-hidden weight="bold" /></Link>
        </div>
      </section>

      <section id="install" className="section bg-tint">
        <div className="shell grid gap-x-16 gap-y-14 lg:grid-cols-[5fr_6fr]">
          <div>
            <h2 className="title">Free and open source</h2>
            <p className="lead mt-4 max-w-[42ch]">No paid version, no account and no tracking. Read the code, change it, or share it.</p>
            <p className="mt-7"><Source /></p>
            <dl className="mt-12 flex gap-10 text-[15px]">
              {[["1.9 MB", "download"], ["43 MB", "of memory"], ["0%", "CPU when idle"]].map(([n, t]) => <div key={t} className="flex flex-col-reverse"><dt>{t}</dt><dd className="text-[27px] leading-tight font-semibold tracking-[-0.035em] text-ink">{n}</dd></div>)}
            </dl>
            <p className="mt-3 text-[14px] text-quiet">Measured on one M4 Mac. Yours will vary.</p>
          </div>
          <ol className="grid content-start gap-9">
            {[
              ["Drag Sash to Applications", "Open Sash.dmg and drop the app in the folder. Quit other window managers and turn off Stage Manager."],
              ["Choose Open Anyway", "Sash is not notarised by Apple, so macOS blocks it the first time. Go to System Settings, Privacy & Security, and allow it there."],
              ["Turn on Accessibility", "macOS asks for this before any app can move windows. Sash starts by itself once it is on."],
            ].map(([t, d], i) => (
              <li key={t} className="grid grid-cols-[44px_1fr] gap-x-4">
                <span aria-hidden className="grid size-11 place-items-center rounded-control bg-ink text-[17px] font-semibold text-white">{i + 1}</span>
                <div><h3 className="heading pt-2">{t}</h3><p className="mt-2 max-w-[50ch]">{d}</p></div>
              </li>
            ))}
            <li className="list-none pl-[60px]"><Link href="/guide" className="link">Read the user guide</Link></li>
          </ol>
        </div>
      </section>

      <section className="section">
        <div className="mx-auto w-[min(760px,100%-40px)]">
          <h2 className="title mb-8">Questions</h2>
          <Faq items={FAQ} />
        </div>
      </section>
    </main>
  );
}

function Meadow({ front = false }: { front?: boolean }) {
  const [wide, small] = front ? ["/scene/scene-front.webp", "/scene/scene-small-front.webp"] : ["/scene/scene.webp", "/scene/scene-small.webp"];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[80%] h-[max(100%,62.5vw)] -translate-y-[80%] max-md:h-[max(100%,125vw)]">
      <picture>
        <source media="(max-width: 767px)" srcSet={asset(small)} width={1200} height={front ? 510 : 1500} />
        <img src={asset(wide)} width={2400} height={front ? 555 : 1500} alt="" fetchPriority={front ? "auto" : "high"} className={`absolute inset-x-0 bottom-0 w-full object-cover ${front ? "h-[37%] max-md:h-[34%]" : "h-full"}`} />
      </picture>
    </div>
  );
}

function Shot({ shot, alt }: { shot: ReturnType<typeof picture>; alt: string }) {
  return shot.src ? <img src={shot.src} width={shot.width} height={shot.height} alt={alt} loading="lazy" className="h-auto w-full drop-shadow-[0_24px_32px_rgb(24_34_56/0.2)]" /> : <div role="img" aria-label={alt} className="w-full rounded-panel bg-tint" style={{ aspectRatio: `${shot.width} / ${shot.height}` }} />;
}
