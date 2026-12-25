// The strip in the page. A close copy of Sources/SashCore/Strip.swift and Geometry.swift, so the demos behave like the app.
export interface Rect { x: number; y: number; w: number; h: number }
/** Where a window belongs. `scrolls` windows move with the row, the others stay put. */
export interface Frame extends Rect { scrolls: boolean; hidden: boolean }
export type Shape = "2" | "3" | "2+1" | "1+2" | "4" | "5" | "6";
export type Dir = "left" | "right" | "up" | "down";
/** A part of the screen, or a size in points. */
export type Width = { r: number } | { p: number };
export interface Column { wins: number[]; weights: number[]; active: number; width: Width; back: Width | null; tabbed: boolean }

const row = (n: number, y: number, h: number): Rect[] => Array.from({ length: n }, (_, i) => ({ x: i / n, y, w: 1 / n, h }));
const box = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
export const CELLS: Record<Shape, Rect[]> = {
  2: row(2, 0, 1), 3: row(3, 0, 1),
  "2+1": [box(0, 0, 0.5, 0.5), box(0, 0.5, 0.5, 0.5), box(0.5, 0, 0.5, 1)],
  "1+2": [box(0, 0, 0.5, 1), box(0.5, 0, 0.5, 0.5), box(0.5, 0.5, 0.5, 0.5)],
  4: [...row(2, 0, 0.5), ...row(2, 0.5, 0.5)], 5: [...row(3, 0, 0.5), ...row(2, 0.5, 0.5)], 6: [...row(3, 0, 0.5), ...row(3, 0.5, 0.5)],
};
export const PRESETS = [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1];
export const TAB_BAR = 30;
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
const swap = <T,>(list: T[], a: number, b: number) => { [list[a], list[b]] = [list[b], list[a]]; };

export class Strip {
  cols: Column[] = []; focus = 0; grid: Shape | null = null; shown: number[] = []; scroll = 0;
  inner = 8; outer = 8; presets = PRESETS;

  constructor(public W: number, public H: number) {}

  copy(): Strip { return Object.assign(new Strip(this.W, this.H), structuredClone({ ...this })); }

  get view() { return Math.max(100, this.W - 2 * this.outer); }
  get tall() { return Math.max(100, this.H - 2 * this.outer); }
  get column(): Column | undefined { return this.cols[this.focus]; }
  get current(): number | undefined { const c = this.column; return c?.wins[c.active]; }
  get order() { return this.cols.flatMap(c => c.wins); }
  indexOf(id: number) { return this.cols.findIndex(c => c.wins.includes(id)); }
  points(r: number) { return Math.floor((this.view + this.inner) * r - this.inner); }
  width(c: Column) { return clamp("r" in c.width ? this.points(c.width.r) : c.width.p, 80, this.view); }
  ratio(c: Column) { return "r" in c.width ? c.width.r : (this.width(c) + this.inner) / (this.view + this.inner); }
  offsets() { let x = 0; return this.cols.map(c => { const at = x; x += this.width(c) + this.inner; return at; }); }
  get content() { return this.cols.length ? this.cols.reduce((n, c) => n + this.width(c) + this.inner, -this.inner) : 0; }

  bounds(): [number, number] {
    const over = this.content - this.view;
    if (over > 0) return [0, over];
    const s = -Math.floor(-over / 2);
    return [s, s];
  }
  clamp(s: number) { return Math.round(clamp(s, ...this.bounds())); }
  /** Slides only as far as needed, or to the middle when the column you came from cannot share the screen. */
  reveal(from?: number) {
    const i = this.focus, c = this.cols[i], s = this.scroll;
    if (!c) { this.scroll = this.clamp(s); return; }
    const x = this.offsets(), w = this.width(c), view = this.view, p = from !== undefined && from !== i ? this.cols[from] : undefined;
    if (p) {
      const lo = Math.min(x[i], x[from!]), hi = Math.max(x[i] + w, x[from!] + this.width(p));
      if (hi - lo > view && !(x[i] >= s - 0.5 && x[i] + w <= s + view + 0.5)) { this.scroll = this.clamp(x[i] - (view - w) / 2); return; }
    }
    this.scroll = this.clamp(x[i] < s ? x[i] : x[i] + w > s + view ? x[i] + w - view : s);
  }
  centre() { this.leave(); const c = this.column; if (c) this.scroll = Math.round(this.offsets()[this.focus] - (this.view - this.width(c)) / 2); }
  /** Ends a swipe at the nearest tidy place, and focuses the column that landed. */
  land(at: number) {
    if (!this.cols.length) return;
    const x = this.offsets(), view = this.view, w = this.cols.map(c => this.width(c)), goal = this.clamp(at);
    this.scroll = x.flatMap((v, i) => [this.clamp(v), this.clamp(v + w[i] - view)]).reduce((a, b) => (Math.abs(b - goal) < Math.abs(a - goal) ? b : a));
    const seen = (i: number) => x[i] >= this.scroll - 1 && x[i] + w[i] <= this.scroll + view + 1;
    if (seen(this.focus)) return;
    this.focus = this.cols.map((_, i) => i).sort((a, b) => +seen(b) - +seen(a) || Math.abs(a - this.focus) - Math.abs(b - this.focus))[0];
  }

  insert(id: number, width: Width) { this.add({ wins: [id], weights: [1], active: 0, width, back: null, tabbed: false }, this.cols.length ? this.focus + 1 : 0); if (this.grid) { if (this.shown.length < CELLS[this.grid].length) this.shown.push(id); else this.leave(); } }
  private add(c: Column, at: number) { const from = this.focus; this.cols.splice(at, 0, c); this.focus = at; this.reveal(from); }
  private take(c: Column, id: number) {
    const i = c.wins.indexOf(id);
    c.wins.splice(i, 1); c.weights.splice(i, 1);
    if (c.active > i || c.active >= c.wins.length) c.active = Math.max(0, c.active - 1);
    if (c.wins.length < 2) c.tabbed = false;
  }
  private put(c: Column, id: number) { c.weights.push(c.weights.reduce((a, b) => a + b, 0) / c.weights.length); c.wins.push(id); c.active = c.wins.length - 1; }
  private drop(i: number) { if (this.cols[i].wins.length) return; this.cols.splice(i, 1); if (this.focus > i || this.focus >= this.cols.length) this.focus = Math.max(0, this.focus - 1); }
  remove(id: number) {
    const i = this.indexOf(id);
    if (i < 0) return;
    this.shown = this.shown.filter(s => s !== id);
    this.take(this.cols[i], id); this.drop(i);
    if (!this.shown.length) this.grid = null;
    this.reveal();
  }

  pick(id: number) {
    const i = this.indexOf(id), from = this.focus;
    if (i < 0) return false;
    this.focus = i; this.cols[i].active = this.cols[i].wins.indexOf(id);
    if (this.grid && !this.shown.includes(id)) this.leave();
    this.reveal(from);
    return true;
  }
  go(i: number) {
    if (this.grid) return i in this.shown && this.pick(this.shown[i]);
    if (!(i in this.cols) || i === this.focus) return false;
    const from = this.focus; this.focus = i; this.reveal(from);
    return true;
  }
  move(d: Dir) {
    if (this.grid) { const next = this.beside(d); return next !== undefined && this.pick(next); }
    if (d === "left" || d === "right") return this.go(this.focus + (d === "right" ? 1 : -1));
    const c = this.column, r = c ? c.active + (d === "down" ? 1 : -1) : -1;
    if (!c || !(r in c.wins)) return false;
    c.active = r;
    return true;
  }
  private beside(d: Dir): number | undefined {
    const cells = CELLS[this.grid!], f = cells[this.shown.indexOf(this.current!)], e = 0.01;
    if (!f) return;
    const rows = (c: Rect) => c.y < f.y + f.h - e && f.y < c.y + c.h - e, cols = (c: Rect) => c.x < f.x + f.w - e && f.x < c.x + c.w - e;
    const fits = { left: (c: Rect) => c.x + c.w <= f.x + e && rows(c), right: (c: Rect) => c.x >= f.x + f.w - e && rows(c), up: (c: Rect) => c.y + c.h <= f.y + e && cols(c), down: (c: Rect) => c.y >= f.y + f.h - e && cols(c) }[d];
    const far = (c: Rect) => Math.hypot(c.x + c.w / 2 - f.x - f.w / 2, c.y + c.h / 2 - f.y - f.h / 2);
    return this.shown.filter((_, i) => fits(cells[i])).sort((a, b) => far(cells[this.shown.indexOf(a)]) - far(cells[this.shown.indexOf(b)]))[0];
  }

  /** Trades places with the neighbour. Sideways moves the whole column, up and down moves inside a stack. */
  trade(d: Dir) {
    if (this.grid) { const other = this.beside(d); if (other === undefined) return false; swap(this.shown, this.shown.indexOf(this.current!), this.shown.indexOf(other)); return true; }
    const c = this.column;
    if (!c) return false;
    if (d === "left" || d === "right") {
      const from = this.focus, to = from + (d === "right" ? 1 : -1);
      if (!(to in this.cols)) return false;
      swap(this.cols, from, to); this.focus = to; this.reveal(from);
    } else {
      const r = c.active, to = r + (d === "down" ? 1 : -1);
      if (!(to in c.wins)) return false;
      swap(c.wins, r, to); swap(c.weights, r, to); c.active = to;
    }
    return true;
  }
  stack() { this.leave(); return this.cols.length > 1 && this.stackInto(this.current!, this.focus > 0 ? this.focus - 1 : 1); }
  stackInto(id: number, target: number) {
    const from = this.indexOf(id);
    if (from < 0 || from === target || !(target in this.cols)) return false;
    const into = this.cols[target];
    this.take(this.cols[from], id); this.put(into, id); this.drop(from);
    this.focus = this.cols.indexOf(into); this.reveal();
    return true;
  }
  unstack() {
    this.leave();
    const c = this.column;
    if (!c || c.wins.length < 2) return false;
    const id = this.current!;
    this.take(c, id); this.add({ wins: [id], weights: [1], active: 0, width: c.width, back: null, tabbed: false }, this.focus + 1);
    return true;
  }
  tabs() { this.leave(); const c = this.column; if (!c || c.wins.length < 2) return false; c.tabbed = !c.tabbed; return true; }
  even() { const c = this.column; if (!c || c.wins.length < 2) return false; c.weights = c.weights.map(() => 1); return true; }

  setWidth(w: Width) { this.leave(); const c = this.column; if (!c) return false; c.width = w; c.back = null; this.reveal(); return true; }
  step(back = false) {
    const c = this.column;
    if (!c) return false;
    const p = this.presets, now = this.ratio(c);
    return this.setWidth({ r: back ? p.findLast(r => r < now - 0.01) ?? p[p.length - 1] : p.find(r => r > now + 0.01) ?? p[0] });
  }
  full() {
    this.leave();
    const c = this.column;
    if (!c) return false;
    if (c.back) { c.width = c.back; c.back = null; } else { c.back = c.width; c.width = { r: 1 }; }
    this.reveal();
    return true;
  }
  match() { this.leave(); const w = this.column?.width; if (!w) return false; for (const c of this.cols) { c.width = w; c.back = null; } this.reveal(); return true; }

  lay(shape: Shape) {
    const all = this.order, n = CELLS[shape].length, x = this.offsets();
    if (!all.length) return false;
    const first = x.findIndex(v => v >= this.scroll - 1), f = Math.max(0, all.indexOf(this.current!));
    let at = first < 0 ? 0 : this.cols.slice(0, first).reduce((k, c) => k + c.wins.length, 0);
    at = Math.min(at, Math.max(0, all.length - n), f);
    if (f >= at + n) at = f - n + 1;
    this.grid = shape; this.shown = all.slice(at, at + n);
    return true;
  }
  leave() { if (!this.grid) return false; this.grid = null; this.shown = []; this.reveal(); return true; }

  /** Runs one of the app's commands by its ID. False when there was nothing to do. */
  run(id: string): boolean {
    const [verb, rest] = [id.slice(0, id.indexOf("-")), id.slice(id.indexOf("-") + 1)];
    if (verb === "focus") return rest === "first" ? this.go(0) : rest === "last" ? this.go((this.grid ? this.shown : this.cols).length - 1) : this.move(rest as Dir);
    if (verb === "move") return this.trade(rest as Dir);
    if (verb === "jump") return this.go(+rest - 1);
    if (verb === "layout") return rest === "strip" ? this.leave() : this.lay(rest as Shape);
    switch (id) {
      case "stack": return this.stack();
      case "unstack": return this.unstack();
      case "tabs": return this.tabs();
      case "equalize": return this.even();
      case "center": if (!this.cols.length) return false; this.centre(); return true;
      case "cycle-width": return this.step();
      case "cycle-width-back": return this.step(true);
      case "full-width": return this.full();
      case "match-widths": return this.match();
    }
    return false;
  }

  frames(): Map<number, Frame> {
    const out = new Map<number, Frame>(), top = this.outer, xs = this.offsets(), g = this.inner, order = this.order, first = order.indexOf(this.shown[0]);
    this.cols.forEach((c, i) => {
      const w = this.width(c), x = this.outer + xs[i], n = c.wins.length, free = this.tall - g * (n - 1), total = c.weights.reduce((a, b) => a + b, 0);
      let y = top;
      c.wins.forEach((id, r) => {
        const h = c.tabbed ? this.tall - TAB_BAR : r === n - 1 ? top + this.tall - y : Math.round((free * c.weights[r]) / total);
        // While a layout is showing, the rest of the row waits past the nearest edge.
        out.set(id, this.grid ? { x: order.indexOf(id) < first ? -w - 40 : this.W + 40, y, w, h, scrolls: false, hidden: true } : { x, y: c.tabbed ? top + TAB_BAR : y, w, h, scrolls: true, hidden: false });
        if (!c.tabbed) y += h + g;
      });
    });
    if (this.grid) this.shown.forEach((id, i) => {
      const c = CELLS[this.grid!][i], x0 = Math.round((this.view + g) * c.x), x1 = Math.round((this.view + g) * (c.x + c.w)), y0 = Math.round((this.tall + g) * c.y), y1 = Math.round((this.tall + g) * (c.y + c.h));
      out.set(id, { x: this.outer + x0, y: top + y0, w: x1 - x0 - g, h: y1 - y0 - g, scrolls: false, hidden: false });
    });
    return out;
  }
}

/** A damped spring stepped with the exact solution. Glides follow the least jerky path. Both can be redirected at any moment. */
export class Spring {
  velocity = 0; private pull = 0; private left: number | null = null; private fresh = false;
  target: number;
  constructor(public value: number) { this.target = value; }
  get still() { return this.left === null && !this.fresh && Math.abs(this.value - this.target) < 0.5 && Math.abs(this.velocity) < 8; }
  jump(v: number) { this.value = this.target = v; this.velocity = this.pull = 0; this.left = null; this.fresh = false; }
  glide(to: number) { this.target = to; this.left = null; this.fresh = true; }
  fling(to: number, velocity: number) { this.target = to; this.velocity = velocity; this.pull = 0; this.left = null; this.fresh = false; }
  /** `time` is roughly how long the move takes to look finished, in seconds. */
  step(dt: number, time: number) {
    if (time <= 0.01) return this.jump(this.target);
    if (this.fresh) { this.fresh = false; this.left = time; }
    if (this.left !== null) {
      const T = this.left;
      if (dt >= T - 1e-6) return this.jump(this.target);
      const s = dt / T, e = this.value - this.target, v = this.velocity * T, a = this.pull * T * T;
      const c3 = -10 * e - 6 * v - 1.5 * a, c4 = 15 * e + 8 * v + 1.5 * a, c5 = -6 * e - 3 * v - 0.5 * a;
      this.value = this.target + e + s * (v + s * (a / 2 + s * (c3 + s * (c4 + s * c5))));
      this.velocity = (v + s * (a + s * (3 * c3 + s * (4 * c4 + s * 5 * c5)))) / T;
      this.pull = (a + s * (6 * c3 + s * (12 * c4 + s * 20 * c5))) / (T * T);
      this.left = T - dt;
      return;
    }
    const o = 6.6 / time, d = this.value - this.target, c = this.velocity + o * d, e = Math.exp(-o * dt);
    this.value = this.target + (d + c * dt) * e; this.velocity = (this.velocity - o * c * dt) * e;
    if (this.still) this.jump(this.target);
  }
}
