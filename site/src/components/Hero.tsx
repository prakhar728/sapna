"use client";
import { motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import Scene from "./Scene";
import { EASE, Waveform } from "./motion";
import { LINKS } from "@/lib/site";

const words = (s: string) => s.split(" ");

export default function Hero() {
  let k = 0;
  const word = (w: string) => (
    <motion.span
      key={k}
      className="inline-block mr-[0.22em]"
      initial={{ opacity: 0, y: "0.5em", filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.7, ease: EASE, delay: 0.05 * k++ }}
    >
      {w}
    </motion.span>
  );
  return (
    <section className="relative pt-10 pb-20 sm:pt-16">
      <div className="grid lg:grid-cols-[1.08fr_0.92fr] gap-12 lg:gap-16 items-center">
        <div className="flex flex-col gap-7">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}
            className="inline-flex w-fit items-center gap-2.5 rounded-full border border-line px-3.5 py-1.5 text-[13px] text-muted">
            <Waveform /> Built live at the Voice AI Mixer, Bolna × WeMakeDevs
          </motion.div>

          <h1 className="text-[clamp(2.5rem,1.2rem+3.7vw,4.7rem)] font-extrabold leading-[0.98] tracking-[-0.045em]">
            {words("Two voice agents.").map(word)}
            <br />
            {words("One delivery,").map(word)}
            <br />
            <span className="relative inline-block">
              <motion.span
                aria-hidden
                className="absolute inset-x-[-0.08em] bottom-[0.06em] top-[0.42em] -z-10 origin-left rounded-[0.12em] bg-accent"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.9, ease: EASE, delay: 0.75 }}
              />
              {words("phone to door.").map(word)}
            </span>
          </h1>

          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.6 }}
            className="max-w-[52ch] text-[clamp(17px,1rem+0.35vw,20px)] leading-relaxed">
            <b>Sapna</b> lets parents order groceries by talking in Hinglish. <b>BrisaVoice</b> answers the delivery
            rider’s call and guides them to the right gate and door. Mummy talks once; nobody calls her for directions.
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.8 }}
            className="flex flex-wrap gap-3">
            <a href={LINKS.sapna} className="group inline-flex items-center gap-2 rounded-full bg-ink text-bg px-5 py-3 font-semibold transition-transform active:scale-[0.98]">
              Meet Sapna <ArrowUpRight size={18} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
            <a href={LINKS.brisa} className="group inline-flex items-center gap-2 rounded-full border border-line px-5 py-3 font-semibold hover:border-edge transition-colors">
              Meet BrisaVoice <ArrowUpRight size={18} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          </motion.div>
        </div>

        <motion.div initial={{ opacity: 0, y: 30, rotate: 1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 0.3 }}>
          <Scene />
        </motion.div>
      </div>
    </section>
  );
}
