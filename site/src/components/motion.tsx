"use client";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

export const EASE = [0.23, 1, 0.32, 1] as const;

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={false}
      whileInView={reduced ? undefined : { y: [12, 0], opacity: [.75, 1] }}
      viewport={{ once: true, amount: .1 }}
      transition={{ duration: .45, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

export function Waveform() {
  return <span className="wave" aria-hidden>
    {[6, 12, 16, 9, 13, 6].map((height, i) =>
      <i key={i} style={{ height, animationDelay: `-${i * .17}s` }}/>)}
  </span>;
}
