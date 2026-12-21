"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { ArrowRight, AudioLines, Check, ListChecks, Mic, ShoppingBasket } from "lucide-react";
import { useRef } from "react";

const steps = [
  { icon: Mic, title: "Mummy says the list", text: "She tells Sapna what she needs in Hinglish. The items appear in her Swiggy Instamart cart as she speaks." },
  { icon: ListChecks, title: "Sapna checks", text: "If the size or brand isn’t clear, Sapna names two options with prices. A “nahi, do kilo” changes the cart right away." },
  { icon: Check, title: "She says “haan”", text: "Sapna reads back the items, total and address. Only a clear yes places the cash-on-delivery order." },
  { icon: ShoppingBasket, title: "The order is placed", text: "One order per call, under the spending cap, paid in cash at the door. Sapna never takes an OTP, PIN or card number." },
];

export default function Handoff() {
  const ref = useRef<HTMLOListElement>(null);
  const {scrollYProgress} = useScroll({ target: ref, offset:["start 65%","end 60%"] });
  const x = useTransform(scrollYProgress,[0,.1,.9,1],["0%","0%","100%","100%"]);
  return <section id="how" className="block-space story">
    <div className="pinned">
      <p className="kicker">How it works</p>
      <h2>From a spoken list to a real cart.</h2>
      <div className="handoff">
        <div className="flex items-center gap-2 text-sm font-medium"><Mic size={17}/> Mummy’s list</div>
        <p>“Ek kilo pyaaz… nahi, do kilo.”</p>
        <div className="flex items-center gap-4 text-sm font-medium">
          Sapna
          <div className="relay" aria-hidden>
            <motion.div className="relay-fill" style={{scaleX:scrollYProgress}}/>
            <motion.div className="relay-icon" style={{left:x}}><AudioLines size={17}/></motion.div>
          </div>
          <ArrowRight size={16}/> Swiggy Instamart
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
