import { REPO, asset } from "@/lib/site";
import { Glyph } from "./glyph";

/** Places that list Sash. The Product Hunt picture comes from them, because its words change with the launch. */
const PLACES = [
  { href: "https://www.producthunt.com/products/sash-2?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-sash-2", body: <img alt="Sash on Product Hunt" width={222} height={48} src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1385544&theme=light" className="h-12 w-[222px] max-w-none" /> },
  { href: "https://macindex.app/apps/sash/", body: <img alt="Sash on MacIndex" width={214} height={48} src={asset("/media/macindex.svg")} className="h-12 w-[214px] max-w-none" /> },
  { href: REPO, body: <span className="flex h-12 items-center gap-2 rounded-full bg-[#fdf6e6] pr-5 pl-4 text-[15.5px] font-semibold tracking-[-0.01em] whitespace-nowrap text-[#2a2140]"><Glyph plain name="code" size={21} />Code on GitHub</span> },
];

/** A small window on the badges, which glide past without end and wait while someone points at them. */
export const Badges = ({ className = "" }: { className?: string }) => (
  <div className={`loop pointer-events-auto w-[300px] max-w-full overflow-hidden ${className}`}>
    <div className="loop-row flex w-max">
      {[0, 1].map(i => (
        <ul key={i} aria-hidden={i > 0 || undefined} aria-label={i ? undefined : "Find Sash on"} className="flex shrink-0 items-center gap-4 py-1 pr-4">
          {PLACES.map(p => <li key={p.href}><a href={p.href} target="_blank" rel="noopener noreferrer" tabIndex={i ? -1 : undefined} draggable={false} className="block rounded-full focus-visible:outline-white">{p.body}</a></li>)}
        </ul>
      ))}
    </div>
  </div>
);
