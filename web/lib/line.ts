// A small copy of the rules in Sources/SashCore/Strip.swift, so the shortcuts page can act out every shortcut.
// Places are parts of the screen: 0 to 1 across, 0 to 1 down.
export interface Column { w: number; back?: number; wins: number[]; share: number[]; tabs: boolean; top: number }
export interface Line { cols: Column[]; at: number; scroll: number; grid: string | null; shown: number[]; floats: number[]; /** Floating windows in front of the row. */ over: boolean; /** The window with focus. */ on: number; /** Slid out of the way. */ aside?: boolean }
export interface Spot { x: number; y: number; w: number; h: number; kind: "hang" | "under" | "float" | "grid"; hidden: boolean; z: number; tabs?: number[] }

export const NAMES = ["Code", "Mail", "Browser", "Notes", "Music", "Calendar", "Chat", "Terminal", "Photos"];
const WIDTHS = [1 / 2, 1 / 3, 1 / 2, 1 / 4, 1 / 4, 1 / 3, 1 / 4, 1 / 2, 1 / 3], STEPS = [1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1];
const col = (w: number, ...wins: number[]): Column => ({ w, wins, share: wins.map(() => 1), tabs: false, top: 0 });

export const start = (at = 1): Line => settle({ cols: WIDTHS.map((w, i) => col(w, i)), at, scroll: 0, grid: null, shown: [], floats: [], over: true, on: at });

const lefts = (l: Line) => { let x = 0; return l.cols.map(c => { const a = x; x += c.w; return a; }); };
const long = (l: Line) => l.cols.reduce((n, c) => n + c.w, 0);
const clamp = (l: Line, s: number) => { const t = long(l); return t <= 1 ? (t - 1) / 2 : Math.max(0, Math.min(t - 1, s)); };
const seen = (l: Line, i: number) => { const x = lefts(l)[i]; return x >= l.scroll - 0.001 && x + l.cols[i].w <= l.scroll + 1.001; };
/** Slides only when the column is not in view, and centres it when it does not fit beside the one you came from. */
function settle(l: Line, from = l.at): Line {
  const c = l.cols[l.at], x = lefts(l)[l.at], before = l.cols[from];
  l.scroll = clamp(l, l.scroll);
  if (!seen(l, l.at)) l.scroll = clamp(l, before && from !== l.at && before.w + c.w <= 1 ? (x < l.scroll ? x : x + c.w - 1) : x + c.w / 2 - 0.5);
  return l;
}
const active = (l: Line) => l.cols[l.at].wins[l.cols[l.at].top];
const row = (n: number, y: number, h: number) => Array.from({ length: n }, (_, i) => ({ x: i / n, y, w: 1 / n, h }));
const GRIDS: Record<string, { x: number; y: number; w: number; h: number }[]> = {
  "2": row(2, 0, 1), "3": row(3, 0, 1), "2+1": [...[0, 0.5].map(y => ({ x: 0, y, w: 0.5, h: 0.5 })), { x: 0.5, y: 0, w: 0.5, h: 1 }], "1+2": [{ x: 0, y: 0, w: 0.5, h: 1 }, ...[0, 0.5].map(y => ({ x: 0.5, y, w: 0.5, h: 0.5 }))],
  "4": [...row(2, 0, 0.5), ...row(2, 0.5, 0.5)], "5": [...row(3, 0, 0.5), ...row(2, 0.5, 0.5)], "6": [...row(3, 0, 0.5), ...row(3, 0.5, 0.5)],
  // Every window at once, small.
  map: [...row(5, 0, 0.5), ...row(4, 0.5, 0.5)],
};

/** What one action does. It returns an equal line when there is nothing to do, as Sash does. */
function act(was: Line, id: string): Line {
  const l: Line = structuredClone(was), [name, arg = ""] = [id.split("-")[0], id.slice(id.indexOf("-") + 1)], all = l.cols.flatMap(c => c.wins);
  const go = (i: number) => { const from = l.at; l.at = Math.max(0, Math.min(l.cols.length - 1, i)); l.on = active(l); return settle(l, from); };
  if (id === "tuck") { l.aside = !l.aside; return l; }
  l.aside = false;
  if (id === "map") { l.grid = "map"; l.shown = all; l.on = active(l); return l; }
  if (name === "setup") {
    // Each setup is another order, other widths and another pair sharing a place.
    const n = Number(arg), order = NAMES.map((_, i) => (i * 2 + n) % NAMES.length), k = n % 3;
    const cols = order.map((w, i) => col(STEPS[(i + n) % 3], w)); cols.splice(k, 2, col(1 / 2, order[k], order[k + 1]));
    return settle({ cols, at: 0, scroll: 0, grid: null, shown: [], floats: [], over: true, on: cols[0].wins[0] });
  }
  if (name === "layout") {
    if (arg === "strip") { l.grid = null; l.shown = []; return go(l.at); }
    const n = GRIDS[arg].length, x = lefts(l), first = x.findIndex(a => a >= l.scroll - 0.001), f = Math.max(0, all.indexOf(active(l)));
    let s = l.cols.slice(0, Math.max(0, first)).reduce((k, c) => k + c.wins.length, 0);
    s = Math.min(s, Math.max(0, all.length - n), f); if (f >= s + n) s = f - n + 1;
    l.grid = arg; l.shown = all.slice(s, s + n); l.on = active(l); return l;
  }
  const find = (w: number) => { l.cols.forEach((c, i) => { const t = c.wins.indexOf(w); if (t >= 0) { l.at = i; c.top = t; } }); l.on = w; };
  if (l.grid && name === "focus" && arg !== "display") {
    const g = GRIDS[l.grid], a = g[l.shown.indexOf(l.on)] ?? g[0], way = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[arg];
    if (!way) { find(l.shown[arg === "first" ? 0 : l.shown.length - 1]); return l; }
    const near = l.shown.map((w, i) => ({ w, dx: g[i].x + g[i].w / 2 - a.x - a.w / 2, dy: g[i].y + g[i].h / 2 - a.y - a.h / 2 })).filter(p => p.dx * way[0] + p.dy * way[1] > 0.1).sort((p, q) => Math.hypot(p.dx, p.dy) - Math.hypot(q.dx, q.dy))[0];
    if (near) find(near.w); return l;
  }
  if (l.grid) { l.grid = null; l.shown = []; settle(l); }
  const c = l.cols[l.at], i = l.at, swap = <T,>(a: T[], p: number, q: number) => { [a[p], a[q]] = [a[q], a[p]]; };
  switch (id) {
    case "focus-left": return go(i - 1); case "focus-right": return go(i + 1); case "focus-first": return go(0); case "focus-last": return go(l.cols.length - 1);
    case "focus-display": l.cols.reverse(); l.at = 0; return go(0);
    case "focus-up": c.top = Math.max(0, c.top - 1); return go(i); case "focus-down": c.top = Math.min(c.wins.length - 1, c.top + 1); return go(i);
    case "move-left": if (i) { swap(l.cols, i, i - 1); l.at--; } return settle(l, i); case "move-right": if (i < l.cols.length - 1) { swap(l.cols, i, i + 1); l.at++; } return settle(l, i);
    case "move-up": if (c.top) { swap(c.wins, c.top, c.top - 1); c.top--; } return l; case "move-down": if (c.top < c.wins.length - 1) { swap(c.wins, c.top, c.top + 1); c.top++; } return l;
    case "stack": { if (l.cols.length < 2) return l; const w = c.wins.splice(c.top, 1)[0]; c.share.splice(c.top, 1); const to = l.cols[i ? i - 1 : 1]; to.wins.push(w); to.share.push(1); to.top = to.wins.length - 1; if (c.wins.length) c.top = Math.min(c.top, c.wins.length - 1); else l.cols.splice(i, 1); l.at = l.cols.indexOf(to); l.on = w; return settle(l); }
    case "unstack": { if (c.wins.length < 2) return l; const w = c.wins.splice(c.top, 1)[0]; c.share.splice(c.top, 1); c.top = Math.min(c.top, c.wins.length - 1); if (c.wins.length < 2) c.tabs = false; l.cols.splice(i + 1, 0, col(c.w, w)); l.at = i + 1; l.on = w; return settle(l, i); }
    case "tabs": if (c.wins.length > 1) c.tabs = !c.tabs; return l;
    case "equalize": c.share = c.share.map(() => 1); return l;
    case "center": { l.scroll = clamp(l, lefts(l)[i] + c.w / 2 - 0.5); return l; }
    case "float": {
      if (l.floats.includes(l.on)) { l.floats = l.floats.filter(w => w !== l.on); l.cols.splice(i + 1, 0, col(1 / 3, l.on)); l.at = i + 1; return settle(l, i); }
      if (l.cols.length < 2) return l; const w = c.wins.splice(c.top, 1)[0]; c.share.splice(c.top, 1); c.top = 0; if (!c.wins.length) l.cols.splice(i, 1); l.at = Math.min(i, l.cols.length - 1); l.floats.push(w); l.over = true; l.on = w; return settle(l);
    }
    case "raise-floating": l.over = true; return l;
    case "next-display": { const w = c.wins.splice(c.top, 1)[0]; c.share.splice(c.top, 1); c.top = 0; if (!c.wins.length) l.cols.splice(i, 1); l.at = Math.min(i, l.cols.length - 1); l.on = active(l); l.floats = l.floats.filter(f => f !== w); return settle(l); }
    case "cycle-width": c.w = STEPS.find(s => s > c.w + 0.01) ?? STEPS[0]; c.back = undefined; return settle(l);
    case "cycle-width-back": c.w = STEPS.findLast(s => s < c.w - 0.01) ?? 1; c.back = undefined; return settle(l);
    case "full-width": if (c.back) { c.w = c.back; c.back = undefined; } else { c.back = c.w; c.w = 1; } return settle(l);
    case "match-widths": l.cols.forEach(o => { o.w = c.w; o.back = undefined; }); return settle(l);
    case "slide": { const s = clamp(l, l.scroll + 0.42); l.scroll = s === l.scroll ? 0 : s; return l; }
  }
  if (name === "jump") return Number(arg) <= l.cols.length ? go(Number(arg) - 1) : l;
  return l;
}

/** A line on which the action has something to do, for when the present one has not. */
function ready(id: string): Line {
  const l = start(2), pair = (top: number, share = [1, 1]) => { l.cols.splice(2, 2, { ...col(1 / 2, 2, 3), share, top }); l.on = active(l); return settle(l); };
  if (id === "focus-first" || id === "focus-left" || id === "move-left") return start(4);
  if (/^(focus|move)-up$/.test(id)) return pair(1);
  if (/^(focus|move)-down$|^tabs$/.test(id)) return pair(0);
  if (id === "unstack") return pair(1);
  if (id === "equalize") return pair(0, [2.4, 1]);
  if (id === "raise-floating") { const f = act(act(act(l, "float"), "focus-right"), "float"); f.over = false; f.on = active(f); return f; }
  if (id === "layout-strip") return act(l, "layout-3");
  if (id === "center") { l.scroll = lefts(l)[2]; return l; }
  if (id.startsWith("jump-")) return start(id === "jump-3" ? 0 : 2);
  return l;
}
const same = (a: Line, b: Line) => JSON.stringify(a) === JSON.stringify(b);
/** The steps to show: the action by itself, or a fitting line first and then the action. */
export function play(now: Line, id: string): Line[] {
  if (id === "station") id = "layout-2+1";
  let l = now;
  // A layout ends when you do something else, and floating windows go back so that they cover nothing.
  if (l.grid && (l.grid === "map" || !/^(layout|focus)-/.test(id))) l = { ...l, grid: null, shown: [] };
  if (l.floats.length && !/^(focus|jump|float|raise|slide)/.test(id)) { l = structuredClone(l); l.cols.splice(l.at + 1, 0, ...l.floats.map(w => col(1 / 3, w))); l.floats = []; l.on = active(l); }
  const show = (n: Line) => (id === "slide" || id === "center" || n.grid ? n : settle(n)), next = show(act(l, id));
  if (!same(next, l) && (id !== "next-display" || l.cols.length > 4) && !(id === "equalize" && l.cols[l.at].share.every(s => s === 1))) return [next];
  const r = ready(id); return [r, show(act(r, id))];
}

export function spots(l: Line): (Spot | null)[] {
  const out: (Spot | null)[] = NAMES.map(() => null), x = lefts(l);
  l.cols.forEach((c, i) => {
    const sum = c.share.reduce((a, b) => a + b, 0); let y = 0;
    c.wins.forEach((w, k) => {
      const h = c.tabs ? 1 : c.share[k] / sum;
      out[w] = { x: x[i] - l.scroll, y: c.tabs ? 0 : y, w: c.w, h, kind: k && !c.tabs ? "under" : "hang", hidden: c.tabs && k !== c.top, z: c.tabs && k === c.top ? 3 : 2, tabs: c.tabs ? c.wins : undefined };
      if (!c.tabs) y += h;
    });
  });
  if (l.grid) { const g = GRIDS[l.grid]; out.forEach((s, w) => { if (!s) return; const k = l.shown.indexOf(w); out[w] = k < 0 ? { ...s, hidden: true, z: 1, tabs: undefined } : { ...g[k], kind: g[k].y ? "under" : "grid", hidden: false, z: 2 }; }); }
  if (l.aside) out.forEach(s => { if (s) { s.x = s.x + s.w / 2 < 0.5 ? s.x - 1 : s.x + 1; } });
  l.floats.forEach((w, k) => { out[w] = { x: 0.36 + (k % 3) * 0.17 - 0.06 * l.floats.length, y: 0.3 + (k % 2) * 0.08, w: 0.27, h: 0.6, kind: "float", hidden: false, z: l.over ? 6 + k : 0 }; });
  return out;
}
