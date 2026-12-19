"use client";
import { motion, useScroll, useMotionValueEvent } from "motion/react";
import { Home, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { LINKS, TEAM } from "@/lib/site";

export default function Nav() {
  const { scrollY } = useScroll();
  const [stuck, setStuck] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setStuck(y > 24));
  return (
    <motion.header
      className={`sticky top-0 z-50 transition-[background,border-color,backdrop-filter] duration-300 border-b ${stuck ? "bg-bg/80 backdrop-blur-xl border-line" : "border-transparent"}`}
    >
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-10 py-3.5 pt-[max(14px,env(safe-area-inset-top))]">
        <a href="#" className="flex items-center gap-2.5 font-bold tracking-tight text-lg">
          <span className="grid size-8 place-items-center rounded-full bg-accent border border-edge"><Home size={16} strokeWidth={2.2} /></span>
          {TEAM}
        </a>
        <nav className="hidden md:flex items-center gap-7 text-sm text-muted">
          {[["Problem", "#problem"], ["Products", "#products"], ["How it works", "#how"], ["Tested", "#tested"], ["Team", "#team"]].map(([l, h]) => (
            <a key={h} href={h} className="hover:text-ink transition-colors">{l}</a>
          ))}
        </nav>
        <a href={LINKS.repo} className="inline-flex items-center gap-1.5 rounded-full bg-ink text-bg px-4 py-2 text-sm font-semibold">
          GitHub <ArrowUpRight size={15} />
        </a>
      </div>
    </motion.header>
  );
}
