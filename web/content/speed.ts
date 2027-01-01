/** The numbers from docs/benchmarks.md. Run scripts/bench.sh again before you change them, and update brand/poster/make.mjs too. */
export const measured = "2026-12-28", now = "1.2.1", before = "1.2.0";
/** Milliseconds from the shortcut until the next window takes your typing, in apps that answer quickly. */
export const typing = { now: 12, before: 283 };
export const facts = [["97.4%", "of frames on time"], ["0.01%", "CPU at rest"], ["12 MB", "memory at start"], ["3.8 MB", "download"]] as const;

type Row = [what: string, before: string, now: string];
export const tables: { title: string; about: string; rows: Row[] }[] = [
  { title: "Apps that answer quickly", about: "Four small windows, and one press after another.", rows: [
    ["You can type in the next window", "283 ms", "12 ms"], ["Same, slowest tenth", "292 ms", "273 ms"], ["The first window moves", "32 ms", "42 ms"], ["The row has landed", "277 ms", "280 ms"], ["Frames on time", "94.5%", "97.4%"]] },
  { title: "One busy app in the row", about: "It keeps every request waiting, as a heavy app does.", rows: [
    ["You can type in the next window", "388 ms", "369 ms"], ["Same, slowest tenth", "494 ms", "480 ms"], ["The first window moves", "35 ms", "24 ms"], ["The row has landed", "285 ms", "279 ms"], ["Frames on time", "82.8%", "85.4%"]] },
  { title: "Your Mac", about: "100% is one processor core. Memory is before you open Settings or the map, and 46 MB after.", rows: [
    ["CPU while sliding nonstop", "5.4%", "4.9%"], ["CPU at rest", "0.02%", "0.01%"], ["Wake-ups at rest", "0.62 a second", "0.37 a second"], ["Memory", "11.5 MB", "11.5 MB"], ["Start until ready", "111 ms", "115 ms"]] },
];
