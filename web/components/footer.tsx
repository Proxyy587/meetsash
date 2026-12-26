import Link from "next/link";
import { guidePath, guides } from "@/lib/content";
import { DOWNLOAD, ISSUES, RELEASES, REPO } from "@/lib/site";
import { Download } from "./button";
import { Ropeway } from "./ropeway";

const pick = (group: string, n: number) => guides.filter(g => g.group === group).slice(0, n).map(g => [g.title, guidePath(g)] as [string, string]);

const COLUMNS: { title: string; links: [string, string][] }[] = [
  { title: "Product", links: [["See it on a Mac", "/#features"], ["Download", DOWNLOAD], ["User guide", "/guide"], ["Shortcuts", "/shortcuts"], ["Changelog", "/changelog"]] },
  { title: "Guides", links: [...pick("Learn", 3), ...pick("Use", 2), ["All guides", "/guides"]] },
  { title: "Compare", links: [["Every window manager", "/compare"], ...pick("Compare", 4)] },
  { title: "Project", links: [["GitHub", REPO], ["Releases", RELEASES], ["Report a problem", ISSUES], ["MIT licence", `${REPO}/blob/main/LICENSE`]] },
];

export function Footer() {
  const link = "inline-block py-1 text-[#bdb9dc] transition-colors hover:text-white focus-visible:outline-white";
  return (
    <footer className="bg-night text-white">
      <div className="relative isolate h-[clamp(540px,86svh,820px)] text-center">
        <Ropeway scene="dusk" fade="h-[26%] to-night to-92%" />
        <div className="shell pointer-events-none relative pt-[clamp(64px,10svh,104px)] [&_a]:pointer-events-auto">
          <h2 className="title-section text-white">Make some <em>room</em></h2>
          <p className="mt-6"><Download className="btn-light" /></p>
        </div>
      </div>
      {/* Overlaps the picture by a hair, so no seam shows on fractional sizes. */}
      <div className="relative -mt-0.5 bg-night">
      <div className="mx-auto grid w-fit max-w-[calc(100%-40px)] grid-cols-2 gap-x-8 gap-y-10 pt-10 pb-14 md:grid-cols-[repeat(4,auto)] md:gap-x-[clamp(32px,6vw,88px)]">
        {COLUMNS.map(c => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="text-[15px] font-semibold text-white">{c.title}</h2>
            <ul className="mt-3 text-[15px] leading-snug md:max-w-[25ch]">{c.links.map(([t, h]) => <li key={h}>{h.startsWith("/") ? <Link href={h} className={link}>{t}</Link> : <a href={h} className={link}>{t}</a>}</li>)}</ul>
          </nav>
        ))}
      </div>
      <p className="shell pb-10 text-center text-[15px] text-[#9c97c4]">Sash is free, and so is its code.</p>
      </div>
    </footer>
  );
}
