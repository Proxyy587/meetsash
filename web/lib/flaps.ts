// A split-flap board, as in a station. Each line of letters is one small canvas that is only drawn while its flaps turn.
import { calm } from "./pane";

const DRUM = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-.,&";
const TURN = 62; // ms for one flap to fall
interface Cell { now: string; next: string; left: number; from: number; to: string }

export class Flaps {
  private cells: Cell[] = []; private g: CanvasRenderingContext2D; private raf = 0; private rows: string[] = [];
  private cw = 0; private ch = 0; private cols = 0; private shown = false; private tone = "#f6efdd";
  constructor(private el: HTMLCanvasElement, private text: string, /** Columns on a wide board. */ private wide: number, private font: string) { this.g = el.getContext("2d")!; }

  /** Fits the letters to the width there is, on two lines when one would be too small to read. */
  fit(width: number) {
    const two = width < 430, cols = two ? 17 : this.wide, cw = Math.min(two ? 21 : 19, Math.floor((width / cols) * 2) / 2), ch = Math.round(cw * 1.7);
    if (cw === this.cw && cols === this.cols) return;
    this.cw = cw; this.ch = ch; this.cols = cols;
    this.rows = [""];
    for (const w of this.text.split(" ")) { const at = this.rows.length - 1, line = this.rows[at]; if (line && line.length + 1 + w.length > cols) this.rows.push(w); else this.rows[at] = line ? `${line} ${w}` : w; }
    const n = this.rows.length, k = Math.min(3, devicePixelRatio || 1), W = cols * cw, H = n * ch + (n - 1) * 3;
    this.el.width = W * k; this.el.height = H * k; this.el.style.width = `${W}px`; this.el.style.height = `${H}px`; this.g.setTransform(k, 0, 0, k, 0, 0);
    this.cells = this.rows.flatMap(r => [...r.padEnd(cols)]).map(c => ({ now: this.shown ? c : " ", next: c, left: 0, from: 0, to: c }));
    this.cells.forEach((_, i) => this.draw(i, 1));
  }
  colour(tone: string) { if (tone !== this.tone) { this.tone = tone; if (!this.raf) this.cells.forEach((_, i) => this.draw(i, 1)); } }

  /** Turns every flap until the words are there. */
  turn(wait = 0) {
    cancelAnimationFrame(this.raf); this.raf = 0; this.shown = true;
    const t0 = performance.now() + wait;
    if (calm()) { this.cells.forEach((c, i) => { c.now = c.to; c.left = 0; this.draw(i, 1); }); return; }
    this.cells.forEach((c, i) => {
      const x = i % this.cols, busy = c.to !== " " || c.now !== " ";
      c.left = busy ? 3 + Math.floor(Math.random() * 4) : x % 3 ? 0 : 1; c.from = t0 + x * 17 + Math.random() * 40; c.next = c.left === 1 ? c.to : this.any();
    });
    const frame = (t: number) => {
      let on = false;
      this.cells.forEach((c, i) => {
        if (!c.left) return; on = true;
        if (t < c.from) return;
        while (c.left && t - c.from >= TURN) { c.now = c.next; c.left--; c.from += TURN; c.next = c.left <= 1 ? c.to : this.any(); }
        this.draw(i, c.left ? (t - c.from) / TURN : 1);
      });
      this.raf = on ? requestAnimationFrame(frame) : 0;
    };
    this.raf = requestAnimationFrame(frame);
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  private any() { return DRUM[1 + Math.floor(Math.random() * 36)]; }

  private half(c: string, x: number, y: number, top: boolean, squash = 1, shade = 0) {
    const { g, cw, ch } = this, w = cw - 1.6, mid = ch / 2;
    g.save(); g.translate(x + 0.8, y + mid); g.scale(1, squash);
    g.beginPath(); g.roundRect(0, top ? -mid : 0, w, mid, top ? [3, 3, 0, 0] : [0, 0, 3, 3]); g.clip();
    g.fillStyle = top ? "#262c3a" : "#1f2431"; g.fillRect(0, -mid, w, ch);
    if (c !== " ") { g.fillStyle = this.tone; g.fillText(c, w / 2, cw * 0.055); }
    if (!top) { g.fillStyle = "rgb(8 10 16 / 0.5)"; g.fillRect(0, 0, w, 0.7); }
    if (shade) { g.fillStyle = `rgb(8 10 16 / ${shade})`; g.fillRect(0, -mid, w, ch); }
    g.restore();
  }
  private draw(i: number, t: number) {
    const c = this.cells[i], { g, cw, ch } = this, x = (i % this.cols) * cw, y = Math.floor(i / this.cols) * (ch + 3);
    g.font = `600 ${cw * 1.12}px ${this.font}`; g.textAlign = "center"; g.textBaseline = "middle";
    g.clearRect(x, y, cw, ch);
    if (t >= 1) { this.half(c.now, x, y, true); this.half(c.now, x, y, false); return; }
    this.half(c.next, x, y, true, 1, 0.4 * (1 - t)); this.half(c.now, x, y, false, 1, 0.3 * t);
    if (t < 0.5) this.half(c.now, x, y, true, Math.cos(t * Math.PI), t * 0.5); else this.half(c.next, x, y, false, Math.sin((t - 0.5) * Math.PI), (1 - t) * 0.5);
  }
}
