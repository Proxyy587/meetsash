import { cap, spoken } from "@/lib/shortcuts";

/** Key caps, read out in words. Pass key names such as "ctrl", "alt", "right" or "s". */
export function Keys({ keys, className = "", dark = false }: { keys: string[]; className?: string; dark?: boolean }) {
  return (
    <span role="img" aria-label={spoken(keys)} className={`inline-flex gap-1 align-[-5px] whitespace-nowrap ${className}`}>
      {keys.map((k, i) => (
        <kbd key={i} aria-hidden className={`inline-grid h-6 min-w-6 place-items-center rounded-key px-1.5 font-sans text-[13px] leading-none font-medium ${dark ? "bg-white/12 text-white" : "bg-panel text-ink shadow-[0_0_0_1px_rgb(16_19_26/0.12),0_2px_0_rgb(16_19_26/0.1)]"}`}>
          {cap(k)}
        </kbd>
      ))}
    </span>
  );
}
