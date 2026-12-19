"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { ArrowRight, AudioLines, Bike, Check, Mic, StickyNote } from "lucide-react";
import { useRef } from "react";

const steps = [
  { icon: Mic, title: "Mummy orders", text: "She tells Sapna what she needs in Hinglish. The items appear in her Swiggy Instamart cart as she speaks." },
  { icon: Check, title: "She says “haan”", text: "Sapna reads back the items, total and address. Only a clear yes places the cash-on-delivery order." },
  { icon: StickyNote, title: "She leaves a note", text: "Sapna removes anything that looks like an OTP or phone number before passing the note to BrisaVoice." },
  { icon: Bike, title: "The rider calls", text: "BrisaVoice answers with the note and cash amount, then guides the rider to the door. Mummy can leave her phone alone." },
];

export default function Handoff() {
  const ref = useRef<HTMLOListElement>(null);
  const {scrollYProgress} = useScroll({ target: ref, offset:["start 65%","end 60%"] });
  const x = useTransform(scrollYProgress,[0,.1,.9,1],["0%","0%","100%","100%"]);
  return <section id="how" className="block-space story">
    <div className="pinned">
      <p className="kicker">How they work together</p>
      <h2>One note connects both calls.</h2>
      <div className="handoff">
        <div className="flex items-center gap-2 text-sm font-medium"><StickyNote size={17}/> Mummy’s note</div>
        <p>“Main neeche aa rahi hoon.”</p>
        <div className="flex items-center gap-4 text-sm font-medium">
          Sapna
          <div className="relay" aria-hidden>
            <motion.div className="relay-fill" style={{scaleX:scrollYProgress}}/>
            <motion.div className="relay-icon" style={{left:x}}><AudioLines size={17}/></motion.div>
          </div>
          <ArrowRight size={16}/> BrisaVoice
        </div>
      </div>
    </div>
    <ol ref={ref} className="steps">
      {steps.map(({icon:Icon,title,text},i)=><li key={title}>
        <div className="flex items-center gap-3"><Icon size={20}/><span className="font-mono text-xs text-muted">0{i+1}</span></div>
        <div><h3>{title}</h3><p>{text}</p></div>
      </li>)}
    </ol>
  </section>;
}
