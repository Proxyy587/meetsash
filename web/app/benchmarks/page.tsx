import type { Metadata } from "next";
import { PageHead } from "@/components/page-head";
import { Speed } from "@/components/speed";
import { before, measured, now, tables, typing } from "@/content/speed";
import { date } from "@/lib/date";
import { DOCS, SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Benchmarks",
  description: `How fast Sash ${now} is next to ${before}: typing, sliding, processor time and memory, and how to measure it yourself.`,
  alternates: { canonical: `${SITE}/benchmarks` },
};

export default function Benchmarks() {
  return (
    <main id="main" className="overflow-x-clip pt-12 pb-28 text-center md:pt-14">
      <div className="shell"><PageHead title={<>Switch windows. Type <em>right away.</em></>}>Sash {now} next to {before}, measured from the outside on {date(measured)}.</PageHead></div>
      <div className="mt-10"><Speed /></div>
      <div className="mx-auto mt-20 grid w-[min(760px,100%-40px)] gap-14">
        {tables.map(({ title, about, rows }) => (
          <section key={title}>
            <h2 className="heading text-ink">{title}</h2>
            <p className="mt-1 text-[16px] text-balance">{about}</p>
            <table className="mt-5 w-full table-fixed text-[16px] tabular-nums max-sm:text-[15px]">
              <thead><tr className="text-[15px] text-quiet"><th scope="col" className="w-[48%] pb-2 text-left font-medium"><span className="sr-only">Measured</span></th><th scope="col" className="pb-2 text-right font-medium">{before}</th><th scope="col" className="pb-2 text-right font-medium">{now}</th></tr></thead>
              <tbody>{rows.map(([what, was, is]) => <tr key={what} className="border-t border-line"><th scope="row" className="py-3 pr-3 text-left font-normal">{what}</th><td className="py-3 text-right">{was}</td><td className="py-3 text-right font-semibold text-ink">{is}</td></tr>)}</tbody>
            </table>
          </section>
        ))}
      </div>
      <div className="mx-auto mt-16 grid w-[min(62ch,100%-40px)] gap-4 text-[17px] text-balance">
        <p>It is not {typing.now} ms every time. Now and then an app still gets the keyboard when the row lands, which is what the slowest tenth shows.</p>
        <p>The first window sets off 10 ms later than before. It waits for the keyboard to change hands, so that all windows leave together.</p>
        <p>This is one Mac with a 60 Hz display. Yours will differ, so <a href={`${DOCS}/benchmarks.md`} className="link">measure it yourself</a>.</p>
      </div>
    </main>
  );
}
