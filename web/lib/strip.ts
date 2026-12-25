import type { Rect } from "./pane";

/** The strip in the page. It follows the same rules as the app: columns keep their width, and the view slides to the one in focus. */
export type Grid = "2" | "3" | "2+1" | "1+2" | "4";
const T = 1 / 3;
const GRIDS: Record<Grid, [number, number, number, number][]> = {
  2: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
  3: [[0, 0, T, 1], [T, 0, T, 1], [2 * T, 0, T, 1]],
  "2+1": [[0, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0, 0.5, 1]],
  "1+2": [[0, 0, 0.5, 1], [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  4: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
};
export const TAB = 40;

interface Column { wins: number[]; ratio: number; active: number; tabbed: boolean; back: number | null }
const column = (wins: number[], ratio: number): Column => ({ wins, ratio, active: 0, tabbed: false, back: null });

export class Strip {
  cols: Column[] = []; focus = 0; scroll = 0; grid: Grid | null = null; shown: number[] = [];
  W = 0; H = 0; gap = 14; small = false;

  constructor(private aspects: number[]) {}

  size(W: number, H: number) {
    const was = this.small;
    this.W = W; this.H = H; this.small = W < 640; this.gap = this.small ? 10 : 16;
    if (!this.cols.length || was !== this.small) this.reset();
    if (!this.grid) this.centre();
  }
  reset() {
    const natural = (a: number) => Math.min(this.small ? 0.86 : 0.62, ((this.H - 2 * this.gap) * a + this.gap) / (this.view + this.gap));
    this.cols = this.aspects.map((a, i) => column([i], natural(a)));
    this.grid = null; this.shown = []; this.focus = 0; this.centre();
  }

  get view() { return this.W - 2 * this.gap; }
  get ratios() { return this.small ? [0.5, 0.7, 0.86, 1] : [0.25, T, 0.5, 2 * T, 0.75, 1]; }
  get column() { return this.cols[this.focus]; }
  get current() { return this.column.wins[this.column.active]; }
  get order() { return this.cols.flatMap(c => c.wins); }
  width(c: Column) { return Math.round((this.view + this.gap) * c.ratio - this.gap); }
  offsets() { let x = 0; return this.cols.map(c => { const at = x; x += this.width(c) + this.gap; return at; }); }
  clamp(s: number) {
    const total = this.cols.reduce((n, c) => n + this.width(c) + this.gap, -this.gap);
    return total <= this.view ? (total - this.view) / 2 : Math.min(Math.max(s, 0), total - this.view);
  }
  rubber(s: number) { const c = this.clamp(s); return c + (s - c) * 0.3; }
  middle(i: number) { return this.clamp(this.offsets()[i] - (this.view - this.width(this.cols[i])) / 2); }
  centre() { this.scroll = this.middle(this.focus); }

  /** Where every window belongs now, and where the tab bar goes. */
  places(): { rects: Rect[]; bar: { x: number; w: number; column: Column } | null } {
    const { gap: g } = this, h = this.H - 2 * g, rects: Rect[] = [];
    let bar = null;
    if (this.grid) {
      const gw = this.view + g, gh = h + g, order = this.order, first = order.indexOf(this.shown[0]);
      GRIDS[this.grid].forEach(([x, y, w, t], i) => { rects[this.shown[i]] = { x: g + Math.round(gw * x), y: g + Math.round(gh * y), w: Math.round(gw * w - g), h: Math.round(gh * t - g) }; });
      order.forEach((id, i) => { if (rects[id]) return; const w = this.width(this.cols.find(c => c.wins.includes(id))!); rects[id] = { x: i < first ? -w - 60 : this.W + 60, y: g, w, h }; });
      return { rects, bar };
    }
    const at = this.offsets();
    this.cols.forEach((c, i) => {
      const w = this.width(c), x = g + at[i] - this.scroll;
      if (c.tabbed) { bar = { x, w, column: c }; for (const id of c.wins) rects[id] = { x, y: g + TAB, w, h: h - TAB }; }
      else { const each = (h + g) / c.wins.length; c.wins.forEach((id, r) => { rects[id] = { x, y: g + Math.round(r * each), w, h: Math.round(each - g) }; }); }
    });
    return { rects, bar };
  }

  go(i: number) { if (i >= 0 && i < this.cols.length) { this.focus = i; this.centre(); } }
  pick(id: number) {
    const i = this.cols.findIndex(c => c.wins.includes(id));
    this.cols[i].active = this.cols[i].wins.indexOf(id); this.focus = i;
    if (!this.grid) this.centre();
  }
  stack() {
    if (this.grid) this.leave();
    if (this.cols.length < 2 || this.column.wins.length > 1) return;
    // The first column has nothing on its left, so the page borrows the next one.
    if (!this.focus) this.focus = 1;
    const c = this.column, left = this.cols[this.focus - 1];
    left.wins.push(...c.wins); left.active = left.wins.length - 1;
    this.cols.splice(this.focus, 1); this.go(this.focus - 1);
  }
  unstack() {
    const c = this.column;
    if (this.grid || c.wins.length < 2) return;
    const [id] = c.wins.splice(c.active, 1);
    c.active = Math.max(0, c.active - 1); if (c.wins.length < 2) c.tabbed = false;
    this.cols.splice(this.focus + 1, 0, column([id], c.ratio)); this.go(this.focus + 1);
  }
  tabs() { if (this.grid) this.leave(); if (this.column.wins.length < 2) this.stack(); this.column.tabbed = !this.column.tabbed; }
  step(d: number) {
    if (this.grid) this.leave();
    const list = this.ratios, c = this.column, i = list.findIndex(r => Math.abs(r - c.ratio) < 0.01);
    const near = i < 0 ? (d > 0 ? list.findIndex(r => r > c.ratio) - 1 : list.findIndex(r => r > c.ratio)) : i;
    c.ratio = list[(near + d + list.length) % list.length]; this.centre();
  }
  full() {
    if (this.grid) this.leave();
    const c = this.column;
    if (c.ratio === 1 && c.back) { c.ratio = c.back; c.back = null; } else if (c.ratio !== 1) { c.back = c.ratio; c.ratio = 1; }
    this.centre();
  }
  lay(name: Grid) {
    const order = this.order, n = GRIDS[name].length;
    if (order.length < n) return;
    const at = Math.max(0, Math.min(order.indexOf(this.grid ? this.shown[0] : this.current), order.length - n));
    this.grid = name; this.shown = order.slice(at, at + n);
    if (!this.shown.includes(this.current)) this.pick(this.shown[0]);
  }
  leave() { this.grid = null; this.shown = []; this.centre(); }
  arrow(dx: number, dy: number) {
    if (this.grid) {
      const cells = GRIDS[this.grid], mid = (c: number[]) => [c[0] + c[2] / 2, c[1] + c[3] / 2], [mx, my] = mid(cells[this.shown.indexOf(this.current)]);
      const best = cells.map((c, i) => { const [x, y] = mid(c); return { i, along: dx ? (x - mx) * dx : (y - my) * dy, off: dx ? Math.abs(y - my) : Math.abs(x - mx) }; })
        .filter(o => o.along > 0.1 && (dx || o.off < 0.1)).sort((a, b) => a.along + a.off - b.along - b.off)[0];
      if (best) this.pick(this.shown[best.i]);
    } else if (dx) this.go(this.focus + dx);
    else { const r = this.column.active + dy; if (r >= 0 && r < this.column.wins.length) this.column.active = r; }
  }
}
