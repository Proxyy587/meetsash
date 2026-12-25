"use client";
import { LazyMotion } from "motion/react";
import * as m from "motion/react-m";

const features = () => import("@/lib/motion-features").then(f => f.default);

/** Content that settles into place the first time you reach it. Its animation code loads after the page. */
export function Reveal({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <LazyMotion features={features} strict>
      <m.div className={className} data-reveal initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "0px 0px -12% 0px" }} transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}>
        {children}
      </m.div>
    </LazyMotion>
  );
}
