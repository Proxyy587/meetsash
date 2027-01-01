import type { Metadata } from "next";
import { PageHead } from "@/components/page-head";
import { Keys } from "@/components/keys";
import { ShortcutBoard } from "@/components/shortcut-board";
import { ACTIONS } from "@/lib/shortcuts";
import { DOCS, SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Shortcuts", description: `All ${ACTIONS.length} Sash shortcuts in four styles, with a keyboard that shows you where the keys are.`, alternates: { canonical: `${SITE}/shortcuts` } };

export default function Shortcuts() {
  return (
    <main id="main" className="shell pt-12 pb-28 md:pt-14">
      <div className="relative z-20"><PageHead title={<>Every <em>shortcut</em></>}>Scroll the list and the Mac acts out all {ACTIONS.length}. Or press the real keys.</PageHead></div>
      <ShortcutBoard />

      <div className="relative z-10 mx-auto mt-16 grid max-w-[980px] gap-6 md:grid-cols-2">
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
