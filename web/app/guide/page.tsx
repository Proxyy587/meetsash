import type { Metadata } from "next";
import Link from "next/link";
import { Contents } from "@/components/contents";
import { PageHead } from "@/components/page-head";
import { Keys } from "@/components/keys";
import { Tune } from "@/components/tune";
import { Recording } from "@/components/recording";
import { type Media, clip, picture } from "@/lib/media";
import { DOCS, DOWNLOAD, ISSUES, RELEASES, SITE } from "@/lib/site";

export const metadata: Metadata = { title: "User guide", description: "Install Sash, move along the strip, set widths, build stacks, use layouts and script it.", alternates: { canonical: `${SITE}/guide` } };

const K = ({ k }: { k: string }) => <Keys keys={k.split(" ")} />;
const B = ({ children }: { children: React.ReactNode }) => <strong className="font-semibold text-ink">{children}</strong>;
const Code = ({ children, label }: { children: string; label: string }) => <pre tabIndex={0} aria-label={label} className="mt-5 overflow-x-auto rounded-control bg-ink px-5 py-4 font-mono text-[14px] leading-relaxed text-[#e6eaf0]"><code>{children}</code></pre>;
const Go = ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to} className="link">{children}</a>;

const PARTS: { id: string; title: string; body: React.ReactNode }[] = [
  { id: "install", title: "Install", body: <>
    <p>Sash needs macOS 14 or later. Before you start, turn off Stage Manager and quit any other window manager.</p>
    <ol>
      <li><Go to={DOWNLOAD}>Download Sash</Go>, open the disk image and drag Sash to Applications.</li>
      <li>Open Sash. macOS says it cannot check the app. Choose <B>Done</B>, not Move to Trash.</li>
      <li>Go to <B>System Settings &gt; Privacy &amp; Security</B> and scroll down to Security. Next to the message about Sash, choose <B>Open Anyway</B>, then confirm.</li>
      <li>Turn Sash on under <B>Accessibility</B> when it asks. It starts by itself.</li>
    </ol>
    <p className="note">The warning appears because Sash is not notarised. Apple only does that for paid developer accounts, and this is a free project. Use Open Anyway only for a copy from the <Go to={RELEASES}>Sash releases page</Go>.</p>
  </> },
  { id: "first-strip", title: "First strip", body: <>
    <p>When Sash starts, your open windows line up as columns on one long strip. Your screen shows part of it, and the strip slides to show the rest.</p>
    <p>A new window opens just right of the current one. The rest move over and stay as wide as they were.</p>
    <Recording clip={clip("hero")} label="windows opening and sliding along the strip" />
  </> },
  { id: "move", title: "Move around", body: <>
    <p>Press <K k="ctrl alt left" /> and <K k="ctrl alt right" /> to go from column to column. Add <K k="shift" /> to move the column itself. <K k="ctrl alt 1" /> to <K k="9" /> jumps straight to one.</p>
    <p>To slide by hand, hold <K k="alt" /> and scroll with two fingers. Clicking a window, the Dock and Command-Tab still work, and the strip follows.</p>
    <p>You can also turn on finger swipes in <B>Settings &gt; Gestures</B>. They start switched off, because nobody has tried them on a real trackpad yet.</p>
  </> },
  { id: "widths", title: "Widths", body: <>
    <p><K k="ctrl alt r" /> goes through six sizes, from a quarter of the screen to all of it. Add <K k="shift" /> to step back.</p>
    <p><K k="ctrl alt f" /> fills the screen, and pressing it again goes back. <K k="ctrl alt b" /> gives every column the same width as this one. You can also drag a window’s edge.</p>
    <Recording clip={clip("widths")} label="a window stepping through its widths" />
  </> },
  { id: "stacks", title: "Stacks and tabs", body: <>
    <p><K k="ctrl alt s" /> drops a window under its left neighbour. <K k="ctrl alt shift s" /> takes it out again.</p>
    <p><K k="ctrl alt up" /> and <K k="ctrl alt down" /> move through the stack. Drag the edge between two windows to change their heights, or press <K k="ctrl alt 0" /> to even them out.</p>
    <p><K k="ctrl alt t" /> turns the stack into tabs, so one window shows at a time at full height.</p>
    <Recording clip={clip("stack")} label="two windows sharing a column" />
  </> },
  { id: "floating", title: "Floating", body: <>
    <p><K k="ctrl alt space" /> lifts a window off the strip. Press it again to put it back. If floating windows get covered, <K k="ctrl alt '" /> brings them forward.</p>
    <p>Dialogs and windows with a fixed size float by themselves.</p>
  </> },
  { id: "layouts", title: "Layouts", body: <>
    <p>A layout shows several windows at once. <K k="ctrl cmd 2" /> puts two side by side, and <K k="ctrl cmd 3" /> to <K k="ctrl cmd 6" /> fit more. <K k="ctrl cmd left" /> and <K k="ctrl cmd right" /> give you two stacked windows beside a tall one.</p>
    <p><K k="ctrl cmd \" /> goes back to the strip, with your order and widths as you left them.</p>
    <p>To choose by hand, drag a window to the top of the screen and drop it on the place you want. <K k="ctrl alt return" /> opens the same choice from the keyboard.</p>
    <Recording clip={clip("layouts")} label="several windows laid out at once" />
  </> },
  { id: "drag", title: "Drag and drop", body: <>
    <p>Take a window by its title bar. A light shows where it will land when you let go.</p>
    <ul>
      <li>Between two windows, or along their title bars: it moves there.</li>
      <li>On the middle of a window: the two share one place as tabs.</li>
      <li>On the lower part of a window: it stacks underneath.</li>
      <li>On another display: it joins the row there.</li>
    </ul>
  </> },
  { id: "map", title: "The map", body: <>
    <p><K k="ctrl alt m" /> shows every window on every display and desktop. Type part of a name to find one, and press <K k="return" /> to go there. You can also drag a window to another place or another row.</p>
  </> },
  { id: "setups", title: "Setups", body: <>
    <p>A setup is a row you save under a name. Arrange your windows, open the map, press <B>Save this row</B> and type a name. Right-click a setup there to replace, move or delete it.</p>
    <p><K k="ctrl alt shift 1" /> opens the first one, up to <K k="9" />. Apps that are closed start by themselves, and each window goes to its place as it appears. Sash remembers which apps, not which documents, so an app opens the way it always does.</p>
  </> },
  { id: "displays", title: "More displays", body: <>
    <p>Every display has its own row. <K k="ctrl alt g" /> goes to the next display, and <K k="ctrl alt n" /> takes the window along.</p>
    <p>When you unplug a display, its windows join a row on the one that is left. Plug it back in, and they return in the same order with the same widths.</p>
  </> },
  { id: "tuck", title: "See the desktop", body: <>
    <p><K k="ctrl alt d" /> slides every window on this display to the sides. Press it again, or go to any window, and they come back.</p>
  </> },
  { id: "board", title: "The board", body: <>
    <p>Click the Sash icon in the menu bar to open the board. Set the width of the current column, or pick a layout and see which apps will fill it.</p>
    <p>The buttons on the side open Settings, float a window, dim the others, and turn Sash on or off.</p>
  </> },
  { id: "app-rules", title: "App rules", body: <>
    <p>Sash puts normal windows on the strip and lets the rest float. To change that for one app, go to <B>Settings &gt; Apps</B>.</p>
    <p>Choose <B>On the strip</B>, <B>Floating</B> or <B>Ignored</B>. Ignored means Sash acts as if the app is not there.</p>
  </> },
  { id: "settings-file", title: "Settings file", body: <>
    <p>Sash keeps its settings in one text file, and you can edit it by hand. Changes apply when you save, and your comments stay put.</p>
    <Code label="Example of the settings file">{`# ~/.config/sash/sash.toml
[layout]
gap_inner = 12
default_column_width = 0.5

[shortcuts.custom]
cycle-width = "ctrl+alt+w"`}</Code>
    <p>The <Go to={`${DOCS}/configuration.md`}>settings reference</Go> lists every option.</p>
  </> },
  { id: "command-line", title: "Command line and links", body: <>
    <p>Choose <B>Install sashctl</B> in <B>Settings &gt; General</B> to control Sash from a terminal. Links do the same from launchers and scripts.</p>
    <Code label="Example commands">{`sashctl focus east
sashctl width 0.5
open "sash://layout?name=2+1"`}</Code>
    <p>If your terminal cannot find it, add <code>~/.local/bin</code> to your <code>PATH</code>. The <Go to={`${DOCS}/cli.md`}>command line reference</Go> has every command.</p>
  </> },
  { id: "quitting", title: "Quitting", body: <>
    <p>Turn Sash off on the board, or quit it, and your windows go back to where they were. No apps close.</p>
    <p>When you turn it on again, windows that are still open return to their old order.</p>
  </> },
  { id: "help", title: "If something goes wrong", body: <>
    <h3>Nothing moves</h3><p>Open <B>Settings &gt; Mac setup</B>. Accessibility may be off, Stage Manager may be on, or another window manager may be running.</p>
    <h3>Accessibility is on, but Sash still asks</h3><p>This can happen after updating from 1.1.1 or earlier. Remove Sash from the Accessibility list with the minus button, then add it again.</p>
    <h3>Open Anyway is missing</h3><p>It only appears after macOS has blocked the app. Open Sash once more, close the warning and look again.</p>
    <h3>A shortcut does nothing</h3><p>macOS or another app may be using it. <B>Settings &gt; Shortcuts</B> marks the ones that clash, and you can record a new key there.</p>
    <h3>An app keeps leaving the strip</h3><p>Some apps move their own windows. After a few tries Sash lets them float, and names them in <B>Settings &gt; Apps</B>.</p>
    <h3>Not tested yet</h3><p>Nobody has tried Sash on an Intel Mac, with a real second monitor, or with three- and four-finger swipes. Second displays work in our tests with a virtual one. If you do, <Go to={ISSUES}>tell us how it went</Go>.</p>
  </> },
];

export default function Guide() {
  const shots = Object.fromEntries((["safari", "textedit", "terminal", "preview"] as const).map(w => [w, picture(`win-${w}.webp`, [1440, 1000])])) as Record<"safari" | "textedit" | "terminal" | "preview", Media>;
  return (
    <main id="main" className="pt-20 pb-10 md:pt-24">
      <div className="shell">
      <PageHead title={<>User <em>guide</em></>}>The keys here are the ones Sash starts with. If you picked another style, see <Link href="/shortcuts" className="link">every shortcut</Link>.</PageHead>
      <div className="mt-14 grid gap-x-10 gap-y-10 lg:grid-cols-[1fr_minmax(0,660px)_1fr]">
        <Contents items={PARTS.map(({ id, title }) => ({ id, text: title }))} />
        <article className="prose w-full min-w-0 max-lg:mx-auto max-lg:max-w-[660px]">
          {PARTS.map(p => <section key={p.id} aria-labelledby={p.id}><h2 id={p.id}>{p.title}</h2>{p.body}</section>)}
        </article>
      </div>
      </div>
      <Tune shots={shots} />
    </main>
  );
}
