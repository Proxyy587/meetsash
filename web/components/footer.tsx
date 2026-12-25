import Link from "next/link";
import { guidePath, guides } from "@/lib/content";
import { DOWNLOAD, ISSUES, RELEASES, REPO, asset } from "@/lib/site";
import { Wordmark } from "./logo";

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
        <Wordmark className="absolute bottom-[34.8%] left-1/2 w-[clamp(280px,47vw,900px)] -translate-x-1/2 text-[#ffe9d6]" />
        <img src={asset("/scene/dusk-front.webp")} width={2000} height={900} alt="" loading="lazy" className="absolute inset-0 size-full object-cover object-bottom" />
        <span className="absolute inset-x-0 -bottom-px h-[24%] bg-linear-to-b from-transparent to-night to-95%" />
      </div>
      {/* Overlaps the picture by a hair, so no seam shows on fractional sizes. */}
      <div className="relative -mt-0.5 bg-night">
      <div className="shell grid grid-cols-2 gap-x-6 gap-y-10 pt-10 pb-14 md:grid-cols-[1fr_1.4fr_1.4fr_1fr]">
        {COLUMNS.map(c => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="text-[15px] font-semibold text-white">{c.title}</h2>
            <ul className="mt-3 text-[15px] leading-snug">{c.links.map(([t, h]) => <li key={h}>{h.startsWith("/") ? <Link href={h} className={link}>{t}</Link> : <a href={h} className={link}>{t}</a>}</li>)}</ul>
          </nav>
        ))}
      </div>
      <p className="shell pb-10 text-[15px] text-[#8f99ad]">Sash is free, and so is its code.</p>
      </div>
    </footer>
  );
}
