"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { GLOW, useGlide } from "@/lib/glide";
import { Download } from "./button";
import { FeedbackButton } from "./feedback";
import { Glyph } from "./glyph";
import { Logo } from "./logo";

/** The few places people look for. Everything else is in the footer. */
const LINKS = [["Compare", "/compare"], ["Shortcuts", "/shortcuts"], ["Guides", "/guides"]] as const;
const HERE: Record<string, number> = { compare: 0 };

export function Nav() {
  const [open, setOpen] = useState(false), [part, setPart] = useState<number | null>(null), path = usePathname().replace(/(\/index)?\.html$/, "") || "/";
  const page = LINKS.findIndex(([, h]) => path === h || path.startsWith(`${h}/`) || (h === "/guides" && path === "/guide"));
  const at = page >= 0 ? page : path === "/" ? part : null;
  const { row, glow, to, back } = useGlide<HTMLElement>(at);

  // On the painted sky the bar is only text. It becomes a pill once you scroll past the headline.
  const home = path === "/", [low, setLow] = useState(false), clear = home && !low && !open;
  useEffect(() => { const read = () => setLow(scrollY > 60); read(); addEventListener("scroll", read, { passive: true }); return () => removeEventListener("scroll", read); }, [path]);

  // A link to a section lands there at once on a fresh page. Later jumps on the same page glide.
  useEffect(() => {
    const at = location.hash.slice(1), to = at && document.getElementById(decodeURIComponent(at));
    if (to && scrollY < 10) to.scrollIntoView();
    const id = setTimeout(() => document.documentElement.setAttribute("data-smooth", ""), 600);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, [open]);

  // The footer is a picture with its own links, so the bar steps aside there.
  const [away, setAway] = useState(false);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setAway(e.isIntersecting), { rootMargin: "0px 0px -70% 0px" });
    const end = document.querySelector("body > footer"); if (end) seen.observe(end);
    return () => { seen.disconnect(); setAway(false); };
  }, [path]);

  // On the home page the mark follows the section in the middle of the screen.
  useEffect(() => {
    if (path !== "/") return;
    const inside = new Set<string>();
    const seen = new IntersectionObserver(list => {
      list.forEach(e => { const n = (e.target as HTMLElement).dataset.nav!; if (e.isIntersecting) inside.add(n); else inside.delete(n); });
      const now = [...inside].at(-1); setPart(now ? HERE[now] ?? null : null);
    }, { rootMargin: "-45% 0px -54% 0px" });
    document.querySelectorAll("[data-nav]").forEach(s => seen.observe(s));
    return () => { seen.disconnect(); setPart(null); };
  }, [path]);

  return (
    <header inert={away} className={`sticky top-[18px] z-40 mx-auto mt-[18px] h-14 w-fit transition-[translate,opacity] duration-400 ease-out max-md:w-[calc(100%-24px)] ${away ? "-translate-y-20 opacity-0" : ""}`}>
      <div className={`flex h-14 items-center rounded-full pr-2 pl-5 transition-[background-color,box-shadow,color] duration-300 ${clear ? "text-white" : "bg-white text-ink shadow-bar"}`}>
        <Link href="/" aria-label="Sash, home" onClick={() => setOpen(false)} className="mr-auto rounded-full md:mr-4"><Logo className="h-7 w-auto" /></Link>
        <nav ref={row} aria-label="Main" onPointerLeave={back} onBlur={back} className="relative hidden items-center gap-1 text-[15px] font-medium md:flex">
          <span ref={glow} aria-hidden className={`${GLOW} ${clear ? "bg-white/16" : "bg-tint"}`} />
          {LINKS.map(([text, href], i) => <Link key={href} href={href} data-glide aria-current={page === i ? "page" : at === i ? "true" : undefined} onPointerEnter={() => to(i)} onFocus={() => to(i)} className={`relative rounded-full px-3.5 py-2 whitespace-nowrap transition-colors duration-200 ${clear ? "text-white" : `hover:text-ink ${at === i ? "text-ink" : "text-quiet"}`}`}>{text}</Link>)}
          <FeedbackButton onPointerEnter={() => to(LINKS.length)} onFocus={() => to(LINKS.length)} className={`relative rounded-full px-3.5 py-2 whitespace-nowrap transition-colors duration-200 ${clear ? "text-white" : "text-quiet hover:text-ink"}`}>Feedback</FeedbackButton>
        </nav>
        <Download small className={`md:ml-3 ${clear ? "btn-light" : ""}`} />
        <button type="button" aria-expanded={open} aria-controls="menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)} className="ml-1 grid size-10 place-items-center rounded-full md:hidden"><Glyph name={open ? "close" : "menu"} weight={2.2} size={21} /></button>
      </div>
      <nav id="menu" aria-label="Menu" inert={!open} className={`absolute inset-x-0 top-full mt-2 grid origin-top rounded-panel bg-white p-3 text-center text-[19px] font-medium shadow-bar transition-[opacity,transform] duration-300 ease-out md:hidden ${open ? "" : "pointer-events-none -translate-y-2 scale-[0.98] opacity-0"}`}>
        {LINKS.map(([text, href], i) => <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={page === i ? "page" : undefined} className={`rounded-full py-2.5 active:bg-tint ${at === i ? "text-ink" : "text-quiet"}`}>{text}</Link>)}
        <FeedbackButton onOpen={() => setOpen(false)} className="rounded-full py-2.5 text-quiet active:bg-tint">Feedback</FeedbackButton>
      </nav>
    </header>
  );
}
