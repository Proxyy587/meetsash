import Link from "next/link";
import { guidePath, guides } from "@/lib/content";
import { DOWNLOAD, ISSUES, RELEASES, REPO } from "@/lib/site";
import { Download } from "./button";
import { Ropeway } from "./ropeway";
import { Wordmark } from "./wordmark";

const pick = (group: string, n: number) => guides.filter(g => g.group === group).slice(0, n).map(g => [g.title, guidePath(g)] as [string, string]);

const COLUMNS: { title: string; links: [string, string][] }[] = [
  { title: "Product", links: [["How it works", "/#features"], ["Download", DOWNLOAD], ["User guide", "/guide"], ["Shortcuts", "/shortcuts"], ["Changelog", "/changelog"]] },
  { title: "Guides", links: [...pick("Learn", 3), ...pick("Use", 2), ["All guides", "/guides"]] },
  { title: "Compare", links: [["Every window manager", "/compare"], ...pick("Compare", 4)] },
  { title: "Project", links: [["GitHub", REPO], ["Releases", RELEASES], ["Report a problem", ISSUES], ["MIT licence", `${REPO}/blob/main/LICENSE`]] },
];

export function Footer() {
  const link = "inline-block py-1 text-[#bdb9dc] transition-colors hover:text-white focus-visible:outline-white";
  return (
    <footer className="bg-night text-white">
      <div className="relative isolate h-[clamp(460px,min(92svh,64vw),980px)] max-md:h-[min(72svh,560px)]">
        <Ropeway scene="dusk" fade="h-[26%] to-night to-92%">
          <Wordmark className="absolute top-[9%] left-1/2 w-[min(80vw,125svh,1180px)] -translate-x-1/2 text-[#fff0df] max-md:top-[14%] max-md:w-[86vw]" />
        </Ropeway>
      </div>
      {/* Overlaps the picture by a hair, so no seam shows on fractional sizes. */}
      <div className="relative -mt-0.5 bg-night">
      <p className="flex justify-center pt-4 pb-10"><Download className="btn-light" /></p>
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
