import type { Metadata } from "next";
import { PageHead } from "@/components/page-head";
import { Keys } from "@/components/keys";
import { ShortcutBoard } from "@/components/shortcut-board";
import { ACTIONS } from "@/lib/shortcuts";
import { DOCS, SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Shortcuts", description: `All ${ACTIONS.length} Sash shortcuts in four styles, with a keyboard that shows you where the keys are.`, alternates: { canonical: `${SITE}/shortcuts` } };

const HAND: [React.ReactNode, string][] = [
  [<>Hold <Keys keys={["alt"]} /> and scroll with two fingers</>, "Slides the strip"],
  [<>Hold <Keys keys={["alt"]} /> and turn a mouse wheel</>, "Moves focus one column at a time"],
  ["Drag a title bar", "Reorders the column"],
  ["Drag a window edge", "Sets the column’s width, or a window’s height in a stack"],
  ["Swipe with three or four fingers", "Slides the strip. Off by default, and not tested on real hardware yet"],
];

export default function Shortcuts() {
  return (
    <main id="main" className="shell pt-20 pb-28 md:pt-24">
      <PageHead title={<>Every <em>shortcut</em></>}>{ACTIONS.length} actions, four ways to press them. Pick a style in Settings, then change any key you like.</PageHead>
      <ShortcutBoard />

      <section className="mt-28">
        <h2 className="title-section text-center">Or use your <em>hands</em></h2>
        <dl className="mx-auto mt-9 max-w-[820px] divide-y divide-line">{HAND.map(([what, does], i) => <div key={i} className="grid gap-x-10 gap-y-0.5 py-4 sm:grid-cols-2"><dt className="font-medium text-ink">{what}</dt><dd>{does}</dd></div>)}</dl>
      </section>
      <div className="mx-auto mt-24 grid max-w-[980px] gap-6 md:grid-cols-2">
        <section className="rounded-panel bg-white p-8 shadow-panel">
          <h2 className="heading">Short extras</h2>
          <p className="mt-2 text-[16px]">Off by default, because they replace word jumps in text and tab switching in browsers. Turn them on in Settings, under Shortcuts.</p>
          <dl className="mt-5 grid grid-cols-[max-content_1fr] items-center gap-x-6 gap-y-3 text-[16px]">
            {([[["alt", "left"], "Focus previous column"], [["alt", "right"], "Focus next column"], [["ctrl", "tab"], "Focus down in a stack"], [["ctrl", "shift", "tab"], "Focus up in a stack"]] as [string[], string][]).map(([k, t]) => <div key={t} className="contents"><dt><Keys keys={k} /></dt><dd>{t}</dd></div>)}
          </dl>
        </section>
        <section className="rounded-panel bg-white p-8 shadow-panel">
          <h2 className="heading">Make your own</h2>
          <p className="mt-2 text-[16px]">In Settings, under Shortcuts, choose Record next to an action and press the keys. Sash warns you when something else already uses them. You can also <a href={`${DOCS}/configuration.md#writing-a-shortcut`} className="link">write them in the settings file</a>.</p>
        </section>
      </div>
    </main>
  );
}
