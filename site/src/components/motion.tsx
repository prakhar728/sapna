"use client";
import { motion, useInView, animate } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export const EASE = [0.23, 1, 0.32, 1] as const;

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.7, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

export function CountUp({ to, prefix = "", suffix = "" }: { to: number; prefix?: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const c = animate(0, to, { duration: 1.4, ease: EASE, onUpdate: (x) => setV(Math.round(x)) });
    return () => c.stop();
  }, [inView, to]);
  return <span ref={ref}>{prefix}{v}{suffix}</span>;
}

export function Waveform({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-[3px] h-4 ${className}`} aria-hidden>
      {[0.9, 0.5, 1, 0.65, 0.8].map((h, i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-full bg-edge"
          initial={{ height: "30%" }}
          animate={{ height: ["30%", `${h * 100}%`, "30%"] }}
          transition={{ duration: 0.9 + i * 0.13, repeat: Infinity, ease: "easeInOut", delay: i * 0.08 }}
        />
      ))}
    </span>
  );
}
