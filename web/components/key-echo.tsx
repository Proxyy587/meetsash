"use client";
import { useEffect } from "react";

/** Presses the key caps on the page along with the real keys. */
export function KeyEcho() {
  useEffect(() => {
    const caps = (e: KeyboardEvent) => document.querySelectorAll(`[data-key="${e.code.replace(/(Left|Right)$/, m => (e.code.startsWith("Arrow") || e.code.startsWith("Bracket") ? m : ""))}"]`);
    const all = () => document.querySelectorAll("[data-key][data-down]").forEach(c => c.removeAttribute("data-down"));
    const down = (e: KeyboardEvent) => { if (!e.repeat) caps(e).forEach(c => c.setAttribute("data-down", "")); };
    // macOS sends no key-up for keys released while Command is down, so letting go of Command clears them all.
    const up = (e: KeyboardEvent) => { if (e.code.startsWith("Meta")) all(); else caps(e).forEach(c => c.removeAttribute("data-down")); };
    addEventListener("keydown", down); addEventListener("keyup", up); addEventListener("blur", all);
    return () => { removeEventListener("keydown", down); removeEventListener("keyup", up); removeEventListener("blur", all); };
  }, []);
  return null;
}
