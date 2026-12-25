import Link from "next/link";
import { guidePath, guides } from "@/lib/content";
import { DOWNLOAD, ISSUES, RELEASES, REPO, asset } from "@/lib/site";
import { WordmarkStrip } from "./wordmark-strip";

const pick = (group: string, n: number) => guides.filter(g => g.group === group).slice(0, n).map(g => [g.title, guidePath(g)] as [string, string]);

const COLUMNS: { title: string; links: [string, string][] }[] = [
  { title: "Product", links: [["Features", "/#features"], ["Download", DOWNLOAD], ["User guide", "/guide"], ["Shortcuts", "/shortcuts"], ["Changelog", "/changelog"]] },
  { title: "Guides", links: [...pick("Learn", 3), ...pick("Use", 2), ["All guides", "/guides"]] },
  { title: "Compare", links: [["Every window manager", "/compare"], ...pick("Compare", 4)] },
  { title: "Project", links: [["GitHub", REPO], ["Releases", RELEASES], ["Report a problem", ISSUES], ["MIT licence", `${REPO}/blob/main/LICENSE`]] },
];

export function Footer() {
  const link = "inline-block py-1 text-[#b9c1d1] transition-colors hover:text-white focus-visible:outline-white";
  return (
    <footer className="bg-night text-white">
      <div className="relative h-[clamp(400px,45vw,860px)] overflow-hidden">
        <img src={asset("/scene/dusk.webp")} width={2000} height={900} alt="" loading="lazy" className="absolute inset-0 size-full object-cover object-bottom" />
        <WordmarkStrip className="absolute bottom-[34.8%] left-1/2 w-[clamp(230px,37vw,720px)] -translate-x-1/2 text-[#ffe9d6]" />
        <img src={asset("/scene/dusk-front.webp")} width={2000} height={900} alt="" loading="lazy" className="pointer-events-none absolute inset-0 size-full object-cover object-bottom" />
        <span className="pointer-events-none absolute inset-x-0 -bottom-px h-[24%] bg-linear-to-b from-transparent to-night to-95%" />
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
      <p className="shell pb-10 text-center text-[15px] text-[#8f99ad]">Sash is free, and so is its code.</p>
      </div>
    </footer>
  );
}
