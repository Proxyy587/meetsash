import Link from "next/link";
import { DOWNLOAD, RELEASES, REPO } from "@/lib/site";
import { Badges } from "./badges";
import { FeedbackButton } from "./feedback";
import { Glyph, type GlyphName } from "./glyph";
import { Stars } from "./descent";
import { Logo } from "./logo";
import { Ropeway } from "./ropeway";
import { Wordmark } from "./wordmark";

const COLUMNS: { glyph: GlyphName; title: string; links: [string, string][] }[] = [
  { glyph: "strip", title: "Product", links: [["How it works", "/#features"], ["User guide", "/guide"], ["Shortcuts", "/shortcuts"], ["Changelog", "/changelog"], ["Benchmarks", "/benchmarks"]] },
  { glyph: "book", title: "Learn", links: [["All guides", "/guides"], ["Compare apps", "/compare"], ["Your first afternoon", "/guides/first-afternoon"], ["Scripts and links", "/guides/scripts-and-links"]] },
  { glyph: "code", title: "Project", links: [["GitHub", REPO], ["Releases", RELEASES], ["Send feedback", "feedback"], ["Licence", `${REPO}/blob/main/LICENSE`]] },
];

/** One picture with everything in its sky. Nothing sits below it. */
export function Footer() {
  const link = "pointer-events-auto inline-block py-1.5 text-[#e6e3f7] transition-colors hover:text-white focus-visible:outline-white";
  return (
    <footer className="relative isolate h-svh max-h-[1000px] min-h-[640px] overflow-hidden bg-night text-white max-md:h-auto max-md:max-h-none max-md:pb-[372px]">
      <Ropeway scene="dusk">
        <Stars className="absolute top-0 left-[28%] h-[30%] w-[36%]! max-md:hidden" seed={11} count={16} />
        <Wordmark className="rise absolute inset-x-0 bottom-[40%] mx-auto w-[min(56vw,clamp(340px,155svh-720px,800px))] max-md:bottom-[250px] max-md:w-[68vw]" />
      </Ropeway>
      {/* The sky behind the text stays clickable, so the line can still be dragged from there. */}
      <div className="pointer-events-none relative mx-auto flex w-[min(1480px,100%-clamp(40px,8vw,144px))] justify-between gap-x-10 gap-y-9 pt-[clamp(40px,7svh,72px)] max-md:flex-col">
        <div>
          <Link href="/" aria-label="Sash, home" className="pointer-events-auto -ml-0.5 inline-block rounded-md focus-visible:outline-white"><Logo className="h-10 w-auto" /></Link>
          <p className="mt-4 text-[18px] leading-normal whitespace-nowrap">Your Mac windows, side by side.<br />Free for everyone.</p>
          <Badges className="mt-6" />
          <p className="mt-5 text-[14px] text-[#e6e3f7]">© 2027 Sash</p>
        </div>
        <div className="grid grid-cols-[repeat(3,auto)] gap-x-[clamp(16px,4.5vw,76px)] max-md:justify-between">
          {COLUMNS.map(c => (
            <nav key={c.title} aria-label={c.title} className="group">
              <h2 className="flex items-center gap-2 text-[16px] font-semibold text-white"><Glyph name={c.glyph} size={20} className="max-sm:hidden" />{c.title}</h2>
              <ul className="mt-2.5 text-[16px] leading-snug max-sm:text-[15px]">{c.links.map(([t, h]) => <li key={h}>{h === "feedback" ? <FeedbackButton className={link}>{t}</FeedbackButton> : h.startsWith("/") ? <Link href={h} className={link}>{t}</Link> : <a href={h} className={link}>{t}</a>}</li>)}</ul>
            </nav>
          ))}
        </div>
      </div>
      <a href={DOWNLOAD} className="btn-primary btn-small btn-light absolute bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap md:bottom-7"><Glyph name="download" size={18} weight={1.9} className="-ml-0.5" />Download for Mac</a>
    </footer>
  );
}
