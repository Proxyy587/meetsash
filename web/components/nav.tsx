"use client";
import { GithubLogoIcon, ListIcon, XIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { REPO } from "@/lib/site";
import { Download } from "./button";
import { Logo } from "./logo";

const LINKS = [["Features", "/#features"], ["Compare", "/compare"], ["Shortcuts", "/shortcuts"], ["Guides", "/guides"], ["Changelog", "/changelog"]] as const;

export function Nav() {
  const [open, setOpen] = useState(false), path = usePathname();
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, [open]);

  const link = (href: string, text: string, className: string) => {
    const here = href !== "/#features" && (path === href || path.startsWith(`${href}/`) || (href === "/guides" && path === "/guide"));
    return <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={here ? "page" : undefined} className={`${className} ${here ? "text-ink" : "text-quiet"} transition-colors hover:text-ink`}>{text}</Link>;
  };

  return (
    <header className="sticky top-3 z-40 mx-auto h-14 w-[min(960px,100%-24px)]">
      {/* The menu opens over the page, so nothing below it moves. */}
      <div className="rounded-bar bg-panel shadow-bar">
      <div className="flex h-14 items-center gap-1 pr-2 pl-4">
        <Link href="/" aria-label="Sash, home" onClick={() => setOpen(false)} className="mr-auto rounded-key text-ink"><Logo className="h-7 w-auto" /></Link>
        <nav aria-label="Main" className="hidden items-center text-[15px] font-medium md:flex">{LINKS.map(([t, h]) => link(h, t, "rounded-control px-3 py-2"))}</nav>
        <a href={REPO} aria-label="Sash on GitHub" className="ml-1 grid size-10 place-items-center rounded-control text-ink transition-colors hover:bg-tint"><GithubLogoIcon size={21} weight="fill" /></a>
        <Download size="small" className="ml-1" />
        <button type="button" aria-expanded={open} aria-controls="menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)} className="grid size-10 place-items-center rounded-control text-ink md:hidden">
          {open ? <XIcon size={21} weight="bold" /> : <ListIcon size={21} weight="bold" />}
        </button>
      </div>
      <nav id="menu" aria-label="Menu" hidden={!open} className="grid px-4 pb-4 text-[19px] font-medium md:hidden">{LINKS.map(([t, h]) => link(h, t, "py-2.5"))}</nav>
      </div>
    </header>
  );
}
