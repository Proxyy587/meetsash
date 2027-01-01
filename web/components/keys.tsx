import { cap, code, spoken } from "@/lib/shortcuts";

const CODES: Record<string, string> = { ctrl: "Control", alt: "Alt", shift: "Shift", cmd: "Meta" };

/** Key caps, read out in words. Pass key names such as "ctrl", "alt", "right" or "s". A cap goes down when you press the real key. */
export function Keys({ keys, className = "" }: { keys: string[]; className?: string }) {
  return (
    <span role="img" aria-label={spoken(keys)} className={`inline-flex gap-1 align-[-5px] whitespace-nowrap ${className}`}>
      {keys.map((k, i) => <kbd key={i} aria-hidden data-key={CODES[k] ?? code(k)} className="cap">{cap(k)}</kbd>)}
    </span>
  );
}
