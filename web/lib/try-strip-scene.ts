import { Spring, type Frame, type Rect } from "./strip";

/** The apps in the captures. Numbers are pixels in the capture: the title bar, the traffic lights, and where the toolbar can be cut when a window is wider than its capture. */
export const APPS = [
  { key: "safari", name: "Safari", title: "Slow Trails", bar: 78, light: 35, zoom: 98, cuts: [345, 372, 916, 1112] },
  { key: "textedit", name: "TextEdit", title: "Field notes.rtf", bar: 44, light: 21, zoom: 84, cuts: null },
  { key: "preview", name: "Preview", title: "Ridge at dusk.png", bar: 71, light: 35, zoom: 98, cuts: [430, 0, 0, 562] },
  { key: "terminal", name: "Terminal", title: "Meadow", bar: 43, light: 21, zoom: 84, cuts: null },
] as const;
export type Shot = { src: string | null; width: number; height: number };
export type Shots = Record<"safari" | "textedit" | "terminal" | "preview", Shot>;
export type Zone = "close" | "zoom" | "bar" | "left" | "right" | "body";
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const AXES = ["x", "y", "w", "h"] as const;
type Axis = (typeof AXES)[number];
const part = (el: HTMLElement, name: string) => el.querySelector<HTMLElement>(`[data-part="${name}"]`);

/** Boxes in boxes that only ever move. Together they show any size up to the size of the outer one, with its corners round. */
class Clip {
  private at: HTMLElement[]; w = 0; h = 0;
  constructor(readonly el: HTMLElement) { this.at = [...el.querySelectorAll<HTMLElement>("[data-clip]")]; }
  size(w: number, h: number) { this.w = w; this.h = h; this.el.style.width = `${w}px`; this.el.style.height = `${h}px`; }
  show(w: number, h: number) {
    const dx = this.w - w, dy = this.h - h, [a, b, c, inside] = this.at;
    a.style.transform = c.style.transform = `translate(${-dx}px,0)`; b.style.transform = `translate(${dx}px,${-dy}px)`; inside.style.transform = `translate(${dx}px,${dy}px)`;
  }
}

class Win {
  now: Rect = { x: 0, y: 0, w: 1, h: 1 }; slot!: Frame; open = false; held: { x: number; y: number } | null = null;
  off: Record<Axis, Spring> = { x: new Spring(0), y: new Spring(0), w: new Spring(0), h: new Spring(0) };
  app: (typeof APPS)[number]; clip: Clip; inner: HTMLElement; anim: Animation | null = null;
  private shade: HTMLElement; private pic: HTMLElement | null; private bar: HTMLElement | null; private mid: HTMLElement | null; private end: HTMLElement | null; private painted = "";
  constructor(readonly el: HTMLElement) {
    this.app = APPS[+el.dataset.app!]; this.inner = part(el, "inner")!; this.clip = new Clip(part(el, "body")!); this.shade = part(el, "shade")!;
    this.pic = part(el, "pic"); this.bar = part(el, "bar"); this.mid = part(el, "mid"); this.end = part(el, "end");
  }
  box(w: number, h: number) { this.clip.size(w, h); this.shade.style.width = `${w}px`; this.shade.style.height = `${h}px`; this.inner.style.width = `${w}px`; this.inner.style.height = `${h}px`; this.painted = ""; }
  /** `s` is the scale of the capture, `k` turns points on the screen into pixels on the page. */
  paint(k: number, s: number, iw: number) {
    const { x, y } = this.now, w = Math.max(1, this.now.w * k), h = Math.max(1, this.now.h * k), key = `${w.toFixed(2)},${h.toFixed(2)}`;
    this.el.style.transform = `translate3d(${(x * k).toFixed(2)}px,${(y * k).toFixed(2)}px,0)`;
    if (key === this.painted) return;
    if (w > this.clip.w + 0.01 || h > this.clip.h + 0.01) this.box(Math.max(w + 48, this.clip.w), Math.max(h, this.clip.h));
    this.painted = key;
    this.clip.show(w, h);
    this.shade.style.transform = `scale(${w / this.clip.w},${h / this.clip.h})`;
    if (!this.pic) return;
    // A web page fits its window, a picture fills it, and text stays the size it is.
    const { key: kind, bar, cuts } = this.app, fit = w / iw, z = !cuts ? s : kind === "safari" ? Math.max(fit, s * 0.62) : Math.max(fit, s);
    const pan = kind === "preview" ? Math.max(0, (1500 - bar) * z - h + bar * s) * 0.8 : 0;
    this.pic.style.transform = `translate(0,${-(z - s) * bar - pan}px) scale(${z})`;
    if (!this.bar) return;
    this.end!.style.transform = `translateX(${kind === "safari" ? w : Math.max(w, iw * s)}px) translateX(-100%)`;
    if (this.mid) { this.mid.style.transform = `translateX(${w / 2}px) translateX(-50%)`; this.mid.style.opacity = w > 1064 * s ? "1" : "0"; }
  }
}

export interface Change { on?: number; scroll?: number; animate?: boolean }

/** One screen of windows. Each window is its place plus an offset that springs back to nothing, as in the app's Engine.swift. */
export class Scene {
  wins = new Map<number, Win>(); scroll = new Spring(0); extra: Spring[] = []; ms = 260; k = 1; tall = 1; border = 3;
  onpaint: (() => void) | null = null;
  private raf = 0; private last = 0; private ring: Clip | null; private on: number | undefined;
  constructor(readonly root: HTMLElement, private shots: Shots) { const r = part(root, "ring"); this.ring = r && new Clip(r); }

  /** `k` pixels per point, and `tall` points at which a capture shows at its own scale. */
  scale(k: number, tall: number) {
    this.k = k; this.tall = tall;
    this.root.style.setProperty("--s", String(this.s)); this.root.style.setProperty("--k", String(k)); this.root.style.setProperty("--corner", `${Math.max(3.5, 11 * Math.min(1, k * 1.05)).toFixed(1)}px`);
  }
  private get s() { return (this.tall * this.k) / 1500; }
  private rest(f: Frame): Rect { return { x: f.x - (f.scrolls ? this.scroll.value : 0), y: f.y, w: f.w, h: f.h }; }

  sync(frames: Map<number, Frame>, { on, scroll, animate = true }: Change = {}) {
    const quick = animate && !calm() && this.ms > 10, seen = new Set<number>();
    for (const el of this.root.querySelectorAll<HTMLElement>("[data-win]")) {
      const id = +el.dataset.win!;
      seen.add(id);
      let w = this.wins.get(id);
      if (!w || w.el !== el) { w = new Win(el); this.wins.set(id, w); }
      const f = frames.get(id);
      if (!f) {
        if (!w.open) continue;
        w.open = false; w.held = null; el.dataset.shut = "";
        w.anim?.cancel(); w.inner.style.opacity = "0";
        if (quick) w.anim = w.inner.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.9)" }], { duration: 190, easing: "cubic-bezier(.4,0,.7,.4)" });
        continue;
      }
      if (!w.open) {
        w.open = true; w.slot = f; delete el.dataset.shut; w.now = this.rest(f);
        for (const a of AXES) w.off[a].jump(0);
        // A window opens in its own place while the row is already making room.
        if (scroll !== undefined && f.scrolls) { w.now.x = f.x - scroll; w.off.x.jump(this.scroll.value - scroll); if (quick) w.off.x.glide(0); }
        w.box(f.w * this.k, f.h * this.k);
        w.anim?.cancel(); w.inner.style.opacity = "1";
        if (quick) w.anim = w.inner.animate([{ opacity: 0, transform: "scale(.86)" }, { opacity: 1, transform: "none" }], { duration: 340, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" });
        if (quick && id === on) this.ring?.el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], { duration: 340 });
      } else {
        w.slot = f;
        const to = this.rest(f);
        for (const a of AXES) { const d = w.now[a] - to[a]; if (Math.abs(w.off[a].value - d) > 0.01) { w.off[a].value = d; w.off[a].glide(0); } }
        w.box(Math.max(w.now.w, f.w) * this.k, Math.max(w.now.h, f.h) * this.k);
      }
    }
    for (const id of this.wins.keys()) if (!seen.has(id)) this.wins.delete(id);
    if (scroll !== undefined && scroll !== this.scroll.target) this.scroll.glide(scroll);
    this.focus(on);
    if (!quick) this.finish();
    this.wake();
  }
  focus(on: number | undefined) {
    if (this.on !== undefined && this.wins.get(this.on)) delete this.wins.get(this.on)!.el.dataset.on;
    this.on = on;
    const w = on === undefined ? undefined : this.wins.get(on);
    if (w) w.el.dataset.on = "";
    if (this.ring) { this.ring.el.style.opacity = w ? "1" : "0"; this.ring.w = 0; }
  }
  /** Everything goes straight to its place. */
  finish() { this.scroll.jump(this.scroll.target); for (const s of this.extra) s.jump(s.target); for (const w of this.wins.values()) for (const a of AXES) w.off[a].jump(0); }
  wake() { if (!this.raf) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; for (const w of this.wins.values()) w.anim?.cancel(); }

  private tick = (time: number) => {
    const dt = this.last ? Math.min((time - this.last) / 1000, 0.034) : 1 / 60, T = this.ms / 1000;
    this.last = time;
    let busy = false;
    for (const s of [this.scroll, ...this.extra]) { if (!s.still) { s.step(dt, T); busy = true; } }
    for (const w of this.wins.values()) {
      if (!w.open) continue;
      for (const a of AXES) if (!w.off[a].still || w.off[a].value) { w.off[a].step(dt, T); busy = true; }
    }
    this.paint(!busy);
    this.raf = busy ? requestAnimationFrame(this.tick) : 0;
  };
  /** Draws every window where it is now. At rest each box takes its final size, so shadows and corners are exact. */
  paint(rest = false) {
    for (const w of this.wins.values()) {
      if (!w.open) continue;
      const r = this.rest(w.slot);
      for (const a of AXES) r[a] += w.off[a].value;
      if (w.held) { r.x = w.held.x; r.y = w.held.y; }
      w.now = r;
      const W = r.w * this.k, H = r.h * this.k;
      if (rest && !w.held && (w.clip.w !== W || w.clip.h !== H)) w.box(W, H);
      w.paint(this.k, this.s, this.shots[w.app.key].width);
    }
    const f = this.on === undefined ? undefined : this.wins.get(this.on), ring = this.ring;
    if (ring && f?.open) {
      const b = this.border * this.k, W = f.now.w * this.k + 2 * b, H = f.now.h * this.k + 2 * b;
      if (W > ring.w || H > ring.h || (rest && (W !== ring.w || H !== ring.h))) ring.size(rest ? W : Math.max(W + 48, ring.w), Math.max(H, ring.h));
      ring.show(W, H);
      ring.el.style.zIndex = f.el.style.zIndex; ring.el.style.transform = `translate3d(${(f.now.x * this.k - b).toFixed(2)}px,${(f.now.y * this.k - b).toFixed(2)}px,0)`;
    }
    this.onpaint?.();
  }

  /** What is under a point, in points from the corner of the screen. */
  hit(x: number, y: number, edge = 0): { id: number; zone: Zone } | null {
    const s = this.s / this.k, near = 11 / this.k;
    let best: Win | null = null, zone: Zone = "body", id = -1;
    for (const [i, w] of this.wins) {
      const n = w.now;
      if (!w.open || w.slot.hidden || y < n.y || y > n.y + n.h || x < n.x - edge || x > n.x + n.w + edge) continue;
      if (best && +(w.el.style.zIndex || 0) < +(best.el.style.zIndex || 0)) continue;
      best = w; id = i;
      const lx = x - n.x, ly = y - n.y, lights = ly < Math.max(w.app.bar * s, 2 * near);
      zone = edge && x < n.x + edge * 0.6 ? "left" : edge && x > n.x + n.w - edge * 0.6 ? "right"
        : lights && Math.abs(lx - w.app.light * s) < near ? "close" : lights && Math.abs(lx - w.app.zoom * s) < near ? "zoom" : ly < Math.max(w.app.bar * s, 26 / this.k) ? "bar" : "body";
    }
    return best && { id, zone };
  }
}
