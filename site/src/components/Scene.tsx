"use client";

import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { Bike, DoorOpen, Pause, Phone, Play, StickyNote } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { EASE, Waveform } from "./motion";

const STAGES = [
  { icon: Phone, label: "Order", lines: [
    ["Mummy", "Ek kilo pyaaz… nahi, do kilo. Aur Amul doodh."],
    ["Sapna", "दो किलो प्याज़ और Amul doodh डाल दिया। पूरा ₹162, ऑर्डर कर दूँ?"],
  ]},
  { icon: StickyNote, label: "Note", lines: [
    ["Mummy", "Haan. Delivery wale ko bolna main neeche aa rahi hoon."],
    ["Sapna → BrisaVoice", "Main neeche aa rahi hoon, guard ke paas ruko · Cash ₹162"],
  ]},
  { icon: Bike, label: "Rider", lines: [
    ["Rider", "Main gate pe hoon, kidhar aana hai?"],
    ["BrisaVoice", "Guard के पास रुकिए, वो नीचे आ रही हैं। ₹162 cash लेना है।"],
  ]},
  { icon: DoorOpen, label: "Door", lines: [
    ["At the door", "Delivered. Mummy never had to give directions."],
  ]},
];

export default function Scene({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { amount: 0.25 });
  const [stage, setStage] = useState(0);
  const [playing, setPlaying] = useState<boolean | null>(null);
  const running = playing ?? (visible && !reduced);

  useEffect(() => {
    if (!running || !visible) return;
    const timer = setTimeout(() => setStage(i => (i + 1) % STAGES.length), 6100);
    return () => clearTimeout(timer);
  }, [stage, running, visible]);

  return (
    <div ref={ref} className="scene" role="group" aria-label="Example delivery conversation" data-stage={stage} data-running={running && visible}>
      <div className="panorama">
        {children}
        <div className="dialogue" aria-live={running ? "off" : "polite"}>
          <AnimatePresence initial={false} mode="wait">
            <motion.div className="exchange" key={stage}
              initial={reduced ? false : { opacity: 0, y: 7 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduced ? 0 : -5 }}
              transition={{ duration: reduced ? 0 : .2, ease: EASE }}>
              {STAGES[stage].lines.map(([who, text], index) => (
                <div className={`speech ${index ? "reply" : ""} ${stage === 1 && index ? "note" : ""}`} key={who}>
                  <div className="flex items-center gap-2 mb-1.5 text-[13px] font-semibold">
                    {stage === 1 && index ? <StickyNote size={15}/> : <Waveform/>}{who}
                  </div>
                  {text}
                </div>
              ))}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div className="player">
        <button className="play" onClick={() => setPlaying(!running)}
          aria-label={running ? "Pause delivery story" : "Play delivery story"}>
          {running ? <Pause size={15} fill="currentColor"/> : <Play size={15} fill="currentColor"/>}
        </button>
        {STAGES.map(({icon:Icon,label},i) => (
          <button key={label} aria-pressed={stage === i}
            onClick={() => { setPlaying(false); setStage(i); }}>
            <Icon size={16}/>{label}
          </button>
        ))}
      </div>
    </div>
  );
}
