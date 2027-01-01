"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { COUNTS, DOWNLOAD, REPO } from "@/lib/site";

/** Set by the stats page, so the people who make Sash do not count themselves. */
export const UNCOUNTED = "sash:uncounted";
let first = true;

const tell = (what: object) => {
  try { if (localStorage.getItem(UNCOUNTED)) return; } catch { /* Storage is off, so this is a visitor. */ }
  navigator.sendBeacon?.("/api/hit", JSON.stringify(what));
};

/** Counts pages opened and the three buttons that matter. No cookies and nothing that names a visitor, see docs/stats.md. */
export function Count() {
  const path = usePathname();
  useEffect(() => {
    if (!COUNTS) return;
    const q = new URLSearchParams(location.search);
    tell({ t: "view", p: path, first, ...(first && { from: document.referrer, tag: q.get("utm_source") ?? q.get("ref") ?? undefined }) });
    first = false;
  }, [path]);
  useEffect(() => {
    if (!COUNTS) return;
    const off = new AbortController();
    addEventListener("click", e => {
      const to = (e.target as Element | null)?.closest?.("a")?.href;
      if (to === DOWNLOAD) tell({ t: "download" }); else if (to?.startsWith(REPO)) tell({ t: "github" });
    }, { signal: off.signal, capture: true });
    addEventListener("sash:feedback", () => tell({ t: "feedback" }), { signal: off.signal });
    return () => off.abort();
  }, []);
  return null;
}
