import { asset } from "@/lib/site";
import { type Rider, RIDERS } from "./answers";

/** The cabin paints at dusk, with someone in each. By day the same cabins have blue windows. */
export const CABINS: { paint: string; low: string; rider: Rider }[] = [
  { paint: "#b8432f", low: "#6a2440", rider: "man" }, { paint: "#4558ab", low: "#2a2c62", rider: "cat" }, { paint: "#b8843f", low: "#6e4545", rider: "hat" },
  { paint: "#3f6f6b", low: "#22405a", rider: "kid" }, { paint: "#6c52a8", low: "#3a2b6b", rider: "man" }, { paint: "#a8445c", low: "#5c2348", rider: "hat" },
];

export const Clouds = ({ scene = "dusk", art, className, style }: { scene?: "day" | "dusk"; art: string; className: string; style?: React.CSSProperties }) => <span aria-hidden className={`pointer-events-none absolute inset-x-0 bg-[length:auto_100%] bg-repeat-x ${className}`} style={{ backgroundImage: `url(${asset(`/scene/${scene}-${art}.webp`)})`, ...style }} />;

export const Wire = ({ className = "" }: { className?: string }) => <svg aria-hidden className={`pointer-events-none absolute inset-x-0 h-4 w-full ${className}`} fill="none"><line x1="0" y1="8" x2="100%" y2="8" stroke="#2a2140" strokeWidth="4.4" /><line x1="0" y1="7.4" x2="100%" y2="7.4" stroke="#8a92c0" strokeWidth="1.3" /></svg>;

export const Hanger = ({ className = "" }: { className?: string }) => (
  <svg aria-hidden viewBox="0 0 60 48" width="60" height="48" className={`relative left-1/2 block -translate-x-1/2 ${className}`} fill="none" strokeLinecap="round">
    {[["#2a2140", 8], ["#6b6f96", 4], ["#b9c2e4", 1.2]].map(([c, w]) => <path key={c} d="M30 12v18M30 28 17 50M30 28l13 22" stroke={c as string} strokeWidth={w} />)}
    <rect x="17" y="4" width="26" height="11" rx="4.5" fill="#4a4c73" stroke="#2a2140" strokeWidth="2.2" />{[23, 37].map(x => <circle key={x} cx={x} cy="6" r="4.8" fill="#7f84ae" stroke="#2a2140" strokeWidth="2.2" />)}
  </svg>
);

const LIGHTS = ["#ff6259", "#ffc130", "#33cc4b"];
/** A cabin that takes the width it is given. When it is squeezed, so is whoever sits in it. Without a height it fills its box. */
export const Body = ({ paint, low, rider, tall, squeeze = false, name, tabs, day = false }: { paint: string; low: string; rider?: Rider; tall?: number; squeeze?: boolean; name?: string; /** Names of the windows that share this cabin as tabs. */ tabs?: string[]; day?: boolean; }) => (
  <span className={`relative block ${tall ? "-mt-0.5" : "h-full"}`} style={tall ? { height: tall } : undefined}>
    <span className="absolute inset-0 flex flex-col overflow-hidden rounded-[15px_15px_24px_24px] border-[3px] border-[#2a2140]" style={{ background: low }}>
      <span className="relative flex h-[23px] shrink-0 items-center gap-[3.5px] overflow-hidden border-b-2 border-[#2a2140]/70 pl-2 shadow-[inset_0_2px_0_rgb(255_255_255/.25)]" style={{ background: paint }}>
        {(!name || tabs || name.length < 9 || !tall) && LIGHTS.map(c => <i key={c} className="size-[8px] shrink-0 rounded-full border-[1.4px] border-[#2a2140]" style={{ background: c }} />)}
        {tabs ? <span className="ml-1.5 flex h-full min-w-0 grow items-end gap-[3px] pr-2">{tabs.map(t => <span key={t} className={`min-w-0 grow basis-0 truncate rounded-t-[6px] px-1.5 text-center text-[11px] leading-[17px] font-semibold ${t === name ? "bg-[#fdf6e6] text-[#2a2140]" : "bg-[#2a2140]/45 text-white"}`}>{t}</span>)}</span>
          : name && <span className={`min-w-0 grow truncate pr-2 text-center text-[12px] leading-[1.3] font-semibold text-white ${tall && name.length > 11 && name.length < 15 ? "tracking-[-0.035em]" : ""}`}>{name}</span>}
      </span>
      <span className={`block min-h-0 grow p-[8px] ${day ? "bg-[#fdf6e6]" : "bg-[#a98aa6]"}`}>
        <span className={`relative grid h-full place-items-center overflow-hidden rounded-[8px] border-[2.4px] border-[#2a2140] bg-linear-to-b ${day ? "from-[#4c78c9] via-[#8db6ea] via-65% to-[#d4e5f8]" : "from-[#ffb65c] via-[#ffd98e] via-60% to-[#ffefc2]"}`}>
          {rider && <svg viewBox="-24 -40 48 40" preserveAspectRatio={squeeze ? "none" : "xMidYMax meet"} className="absolute inset-x-[8%] bottom-0 h-[86%] w-[84%]" style={{ fill: day ? "#3a4a86" : "#7a3b2e", "--hair": day ? "#2c355f" : "#5e2b25" } as React.CSSProperties}>{RIDERS[rider]}</svg>}
          <span className="absolute inset-0 bg-[linear-gradient(115deg,transparent_38%,rgb(255_255_255/.22)_38%_50%,transparent_50%)]" />
        </span>
      </span>
      <span className="block h-[15px] shrink-0 border-t-2 border-[#2a2140]/60" />
    </span>
  </span>
);
