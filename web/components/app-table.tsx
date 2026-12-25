import type { App } from "@/content/types";

export const kind = (a: App) => a.model[0].toUpperCase() + a.model.slice(1);

/** A short comparison. On phones each app becomes a small block instead of a row. */
export function AppTable({ apps, label }: { apps: App[]; label: string }) {
  const cell = "max-md:block max-md:p-0 md:px-4 md:py-4 align-top";
  return (
    <table className="w-full border-collapse text-left text-[15px] leading-snug max-md:block">
      <caption className="sr-only">{label}</caption>
      <thead className="max-md:sr-only"><tr className="text-[14px] text-quiet">{["App", "Layout", "When you open a window", "Price", "macOS"].map(h => <th key={h} scope="col" className="px-4 pb-3 font-medium">{h}</th>)}</tr></thead>
      <tbody className="max-md:block">
        {apps.map(a => (
          <tr key={a.slug} className={`max-md:block max-md:px-4 max-md:py-4 ${a.ours ? "bg-[#e4e9f0] max-md:rounded-control md:[&>:first-child]:rounded-l-control md:[&>:last-child]:rounded-r-control" : "border-b border-line last:border-0"}`}>
            <th scope="row" className={`${cell} text-[17px] font-semibold text-ink`}>{a.name}</th>
            <td className={`${cell} md:whitespace-nowrap max-md:text-quiet`}>{kind(a)}</td>
            <td className={`${cell} max-md:my-1.5 max-md:text-ink md:max-w-[38ch]`}>{a.onOpen}</td>
            <td className={`${cell} md:max-w-[20ch]`}>{a.price}</td>
            <td className={`${cell} md:max-w-[18ch] max-md:before:content-['macOS_'] ${/^Not stated/.test(a.macos) ? "max-md:hidden" : ""}`}>{a.macos}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
