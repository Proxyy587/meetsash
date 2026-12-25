"use client";
import { useEffect, useRef } from "react";
import { DAY, SMALL, type Flora, type Sprite } from "@/lib/flora";
import { calm } from "@/lib/pane";
import { asset } from "@/lib/site";

const MOST = 15;
const sheetOf = (name: string) => `url(${asset(`/scene/${name}-flora.webp`)})`;

/** Cuts one plant out of the sheet, whatever size it is shown at. */
const cut = (f: Flora, s: Sprite, name: string) => ({
  backgroundImage: sheetOf(name), backgroundSize: `${(f.sheet[0] / s.w) * 100}% ${(f.sheet[1] / s.h) * 100}%`,
  backgroundPosition: `${(s.ax / (f.sheet[0] - s.w)) * 100}% ${(s.ay / (f.sheet[1] - s.h)) * 100}%`, transformOrigin: `${s.root * 100}% 100%`,
});

function Layers({ flora: f, name }: { flora: Flora; name: "day" | "small" }) {
  const [mx, my, mw, mh] = f.meadow;
  return (
    <div data-scene={name} className={`absolute bottom-0 left-1/2 -translate-x-1/2 ${name === "day" ? "aspect-[8/5] w-[max(100cqw,160cqh)] max-md:hidden" : "aspect-[4/5] w-[max(100cqw,80cqh)] md:hidden"}`}>
      <img data-far src={asset(`/scene/${name}-back.webp`)} width={f.W * 3} height={f.H * 3} alt="" loading={name === "day" ? "eager" : "lazy"} fetchPriority="high" draggable={false} className="absolute bottom-0 -left-[1%] w-[102%] max-w-none" />
      <img data-meadow src={asset(`/scene/${name}-meadow.webp`)} width={mw * 3} height={mh * 3} alt="" loading={name === "day" ? "eager" : "lazy"} draggable={false} className="absolute max-w-none" style={{ left: `${(mx / f.W) * 102 - 1}%`, top: `${(my / f.H) * 100}%`, width: `${(mw / f.W) * 102}%`, height: `${(mh / f.H) * 100}%` }} />
      <div data-planted className="absolute inset-0" />
      {f.flowers.map((s, i) => <span key={i} data-flower={i} className="absolute" style={{ left: `${(s.x / f.W) * 100}%`, top: `${(s.y / f.H) * 100}%`, width: `${(s.w / f.W) * 100}%`, height: `${(s.h / f.H) * 100}%`, ...cut(f, s, name) }} />)}
    </div>
  );
}

/** The morning scene behind the headline. The layers drift apart a little, the flowers lean away from the pointer, and a click plants one more. */
export function Meadow() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current!, hero = el.parentElement!, still = calm();
    const scene = () => [...el.querySelectorAll<HTMLElement>("[data-scene]")].find(s => s.offsetWidth)!;
    let raf = 0, last = 0, at = { x: 0, y: 0 }, goal = { x: 0, y: 0 }, mouse: { x: number; y: number } | null = null;
    let now = scene(), flora: Flora = now.dataset.scene === "day" ? DAY : SMALL, plants: { el: HTMLElement; x: number; y: number; far: number; bend: number; v: number }[] = [];

    const read = () => {
      now = scene(); flora = now.dataset.scene === "day" ? DAY : SMALL;
      const W = now.offsetWidth, H = now.offsetHeight;
      plants = [...now.querySelectorAll<HTMLElement>("[data-flower]")].map((f, i) => {
        const s = flora.flowers[i], old = plants.find(p => p.el === f);
        return { el: f, x: ((s.x + s.w / 2) / flora.W) * W, y: ((s.y + s.w / 2) / flora.H) * H, far: Math.min(1, s.r / 45), bend: old?.bend ?? 0, v: old?.v ?? 0 };
      });
      now.querySelectorAll<HTMLElement>("[data-planted] > span").forEach(p => plants.push({ el: p, x: p.offsetLeft + p.offsetWidth / 2, y: p.offsetTop + p.offsetWidth / 2, far: 0.12, bend: 0, v: 0 }));
    };
    const frame = (t: number) => {
      const dt = Math.min(0.034, (t - last) / 1000 || 0.016); last = t;
      const k = 1 - Math.exp(-dt * 7); at.x += (goal.x - at.x) * k; at.y += (goal.y - at.y) * k;
      let busy = Math.abs(goal.x - at.x) + Math.abs(goal.y - at.y) > 0.002;
      now.querySelector<HTMLElement>("[data-far]")!.style.transform = `translate3d(${-at.x * 5}px,${Math.min(0, -at.y * 3)}px,0)`;
      now.querySelector<HTMLElement>("[data-meadow]")!.style.transform = `translate3d(${at.x * 3}px,0,0)`;
      const reach = Math.max(170, now.offsetWidth * 0.13);
      for (const p of plants) {
        let want = 0;
        if (mouse) { const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy * 0.8); if (d < reach) want = Math.sign(dx || 1) * (1 - d / reach) ** 1.4 * (13 - 6 * p.far); }
        // A loose spring, so a flower swings past upright once and settles.
        p.v += ((want - p.bend) * 90 - p.v * 11) * dt; p.bend += p.v * dt;
        if (Math.abs(p.v) + Math.abs(want - p.bend) > 0.02) busy = true;
        p.el.style.transform = `translate3d(${at.x * (4 + p.far * 14)}px,0,0) rotate(${p.bend.toFixed(3)}deg)`;
      }
      raf = busy ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => { if (!raf && !still) { last = performance.now(); raf = requestAnimationFrame(frame); } };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const b = hero.getBoundingClientRect(), s = now.getBoundingClientRect();
      goal = { x: ((e.clientX - b.left) / b.width) * 2 - 1, y: ((e.clientY - b.top) / b.height) * 2 - 1 };
      mouse = { x: e.clientX - s.left, y: e.clientY - s.top }; wake();
    };
    const leave = () => { goal = { x: 0, y: 0 }; mouse = null; wake(); };

    const plant = (e: MouseEvent) => {
      if ((e.target as Element).closest("a, button") || getSelection()?.toString()) return;
      const b = now.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * flora.W, y = ((e.clientY - b.top) / b.height) * flora.H;
      const [mid, side, pow] = flora.ground, grass = mid - side * Math.abs(x / (flora.W / 2) - 1) ** pow + 4;
      if (y < grass) return;
      const bed = now.querySelector<HTMLElement>("[data-planted]")!, n = Number(bed.dataset.n ?? 0), s = DAY.seeds[n % DAY.seeds.length]; bed.dataset.n = String(n + 1);
      const size = 0.42 + 0.6 * Math.min(1, (y - grass) / 90), w = s.w * size, h = s.h * size, p = document.createElement("span");
      p.className = "absolute"; Object.assign(p.style, cut(DAY, s, "day"), { left: `${((x - w * s.root) / flora.W) * 100}%`, top: `${((y - h) / flora.H) * 100}%`, width: `${(w / flora.W) * 100}%`, height: `${(h / flora.H) * 100}%`, zIndex: String(Math.round(y)) });
      bed.append(p);
      if (bed.children.length > MOST) { const old = bed.children[0] as HTMLElement; if (still) old.remove(); else old.animate({ opacity: [1, 0] }, 300).onfinish = () => { old.remove(); read(); }; }
      if (!still) p.animate({ transform: ["scale(0.2, 0)", "scale(0.94, 1.12)", "scale(1.03, 0.96)", "scale(1)"] }, { duration: 520, easing: "cubic-bezier(.22,1,.36,1)" });
      read(); wake();
    };

    read();
    const fit = new ResizeObserver(read); fit.observe(el);
    hero.addEventListener("pointermove", move); hero.addEventListener("pointerleave", leave); hero.addEventListener("click", plant);
    return () => { cancelAnimationFrame(raf); fit.disconnect(); hero.removeEventListener("pointermove", move); hero.removeEventListener("pointerleave", leave); hero.removeEventListener("click", plant); };
  }, []);

  return (
    <div ref={root} aria-hidden className="absolute inset-0 overflow-hidden select-none [container-type:size]">
      <Layers flora={DAY} name="day" />
      <Layers flora={SMALL} name="small" />
    </div>
  );
}
