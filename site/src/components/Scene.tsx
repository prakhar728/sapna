"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Bike, DoorOpen, Phone, StickyNote, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { EASE } from "./motion";

type Line =
  | { kind: "msg"; who: string; text: string; agent?: boolean; deva?: boolean; stage: number }
  | { kind: "note"; text: string; stage: number }
  | { kind: "done"; text: string; stage: number };

const LINES: Line[] = [
  { kind: "msg", who: "Mummy", text: "Ek kilo pyaaz… nahi, do kilo. Aur Amul doodh.", stage: 0 },
  { kind: "msg", who: "Sapna", agent: true, deva: true, text: "दो किलो प्याज़ और Amul doodh डाल दिया। पूरा ₹162, ऑर्डर कर दूँ?", stage: 0 },
  { kind: "msg", who: "Mummy", text: "Haan. Delivery wale ko bolna main neeche aa rahi hoon.", stage: 0 },
  { kind: "note", text: "Main neeche aa rahi hoon, guard ke paas ruko · Cash ₹162", stage: 1 },
  { kind: "msg", who: "Rider", text: "Main gate pe hoon, kidhar aana hai?", stage: 2 },
  { kind: "msg", who: "BrisaVoice", agent: true, deva: true, text: "Guard के पास रुकिए, वो नीचे आ रही हैं। ₹162 cash लेना है।", stage: 2 },
  { kind: "done", text: "Delivered at the door. Mummy never gave directions.", stage: 3 },
];

const STAGES = [
  { icon: Phone, label: "Mummy orders" },
  { icon: StickyNote, label: "Note passed" },
  { icon: Bike, label: "Rider calls" },
  { icon: DoorOpen, label: "At the door" },
];

export default function Scene() {
  const reduced = useReducedMotion();
  const [step, setShown] = useState(1);
  const [typing, setTyping] = useState(false);
  const shown = reduced ? LINES.length : step;

  useEffect(() => {
    if (reduced) return;
    let t: ReturnType<typeof setTimeout>;
    if (shown >= LINES.length) {
      t = setTimeout(() => setShown(1), 4200);
    } else {
      const next = LINES[shown];
      const isAgent = next.kind === "msg" && next.agent;
      if (isAgent && !typing) t = setTimeout(() => setTyping(true), 700);
      else t = setTimeout(() => { setTyping(false); setShown((s) => s + 1); }, isAgent ? 1100 : 1700);
    }
    return () => clearTimeout(t);
  }, [shown, typing, reduced]);

  const stage = LINES[Math.max(0, shown - 1)].stage;
  const next = LINES[shown];

  return (
    <div className="relative rounded-[28px] border border-line bg-surface p-4 sm:p-5 shadow-[0_1px_0_var(--line)]">
      <div className="grid grid-cols-4 gap-1.5 mb-4">
        {STAGES.map(({ icon: Icon, label }, i) => (
          <div key={label} className="relative rounded-xl px-2 py-2 text-center">
            {stage === i && (
              <motion.div layoutId="stage" className="absolute inset-0 rounded-xl bg-accent" transition={{ duration: 0.5, ease: EASE }} />
            )}
            <div className={`relative flex flex-col items-center gap-1 text-[11px] sm:text-xs leading-tight ${stage >= i ? "text-ink" : "text-muted"}`}>
              <Icon size={17} strokeWidth={1.8} />
              {label}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2.5 min-h-[470px] sm:min-h-[440px]">
        <AnimatePresence initial={false} mode="popLayout">
          {LINES.slice(0, shown).map((l, i) => (
            <motion.div
              key={`${i}-${shown >= i ? "on" : "off"}`}
              layout
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
              className={l.kind === "msg" && l.agent ? "self-end" : l.kind === "msg" ? "self-start" : "self-stretch"}
            >
              {l.kind === "msg" && (
                <div className={`max-w-[34ch] rounded-2xl px-4 py-2.5 text-[15px] leading-snug ${l.agent ? "bg-accent rounded-br-md" : "bg-bg border border-line rounded-bl-md"}`}>
                  <div className="text-[11px] text-muted mb-0.5">{l.who}</div>
                  <div className={l.deva ? "font-[family-name:var(--font-deva)]" : ""}>{l.text}</div>
                </div>
              )}
              {l.kind === "note" && (
                <div className="mx-auto max-w-[40ch] rounded-2xl border-[1.5px] border-dashed border-edge bg-bg px-4 py-3 text-[14px]">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted mb-1"><StickyNote size={13} /> Sapna → BrisaVoice, today’s note</div>
                  {l.text}
                </div>
              )}
              {l.kind === "done" && (
                <div className="mx-auto flex items-center gap-2 rounded-full bg-ink text-bg px-4 py-2 text-[13px] font-medium">
                  <ShieldCheck size={15} /> {l.text}
                </div>
              )}
            </motion.div>
          ))}
          {typing && next?.kind === "msg" && (
            <motion.div key="typing" layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="self-end">
              <div className="flex gap-1 rounded-2xl rounded-br-md bg-accent px-4 py-3.5">
                {[0, 1, 2].map((d) => (
                  <motion.span key={d} className="size-1.5 rounded-full bg-ink/60" animate={{ y: [0, -4, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: d * 0.12 }} />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
