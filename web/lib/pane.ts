// Windows on the page. Each one is a few nested boxes, and every frame only writes transforms:
// the box takes the larger size before a move, the clips slide to show the size in between, and it takes its final size after.
export interface Rect { x: number; y: number; w: number; h: number }
type Ease = (t: number) => number;

export const inOut: Ease = t => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
export const out: Ease = t => 1 - (1 - t) ** 3;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

class Pane {
  now: Rect | null = null; from!: Rect; to!: Rect;
  private lw = -1; private lh = -1;
  private shade: HTMLElement; private clips: HTMLElement[][]; private img: HTMLElement | null;
  constructor(readonly el: HTMLElement, private iw: number, private ih: number) {
    this.shade = el.querySelector<HTMLElement>(".pane-shade")!;
    this.clips = [...el.querySelectorAll<HTMLElement>(".pane-ring, .pane-body")].map(b => [...b.querySelectorAll<HTMLElement>(".clip")]);
    this.img = el.querySelector("img");
  }
  box(w: number, h: number) {
    if (w === this.lw && h === this.lh) return;
    this.lw = w; this.lh = h; this.el.style.width = `${w}px`; this.el.style.height = `${h}px`;
  }
  /** `tall` is the height at which the capture shows at its own scale. Wider than the capture, it grows to fill. */
  paint(tall: number) {
    const { x, y, w, h } = this.now!, dx = this.lw - w, dy = this.lh - h;
    this.el.style.transform = `translate3d(${x}px,${y}px,0)`;
    for (const [right, bottom, both] of this.clips) {
      right.style.transform = both.style.transform = `translate3d(${-dx}px,0,0)`;
      bottom.style.transform = `translate3d(${dx}px,${-dy}px,0)`;
    }
    this.shade.style.transform = `scale(${w / this.lw},${h / this.lh})`;
    if (this.img) this.img.style.transform = `translate3d(${dx}px,${dy}px,0) scale(${Math.max(tall / this.ih, w / this.iw, h / this.ih)})`;
  }
}

/** A set of panes that move together. */
export class Stage {
  readonly panes: Pane[]; tall = 0;
  private raf = 0;
  constructor(els: HTMLElement[], sizes: { width: number; height: number }[]) {
    this.panes = els.map((el, i) => new Pane(el, sizes[i].width, sizes[i].height));
  }
  /** Moves every pane to its place. A null place leaves the pane where it is. */
  move(places: (Rect | null)[], ms: number, ease: Ease = inOut) {
    cancelAnimationFrame(this.raf);
    const moving = this.panes.filter((p, i) => { const to = places[i]; if (!to) return false; p.to = to; p.from = p.now && ms ? { ...p.now } : to; p.box(Math.max(p.from.w, to.w), Math.max(p.from.h, to.h)); return true; });
    const draw = (t: number) => {
      const e = ease(t);
      for (const p of moving) {
        p.now = t === 1 ? p.to : { x: mix(p.from.x, p.to.x, e), y: mix(p.from.y, p.to.y, e), w: mix(p.from.w, p.to.w, e), h: mix(p.from.h, p.to.h, e) };
        if (t === 1) p.box(p.to.w, p.to.h);
        p.paint(this.tall);
      }
    };
    if (!ms) return draw(1);
    let start = 0;
    const frame = (time: number) => { start ||= time; const t = Math.min(1, (time - start) / ms); draw(t); if (t < 1) this.raf = requestAnimationFrame(frame); };
    this.raf = requestAnimationFrame(frame);
  }
  place(i: number, r: Rect) { const p = this.panes[i]; p.box(r.w, r.h); p.now = r; p.paint(this.tall); }
  stop() { cancelAnimationFrame(this.raf); }
}

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
