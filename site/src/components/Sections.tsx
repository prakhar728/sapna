"use client";
import { motion, useScroll, useTransform } from "motion/react";
import {
  ArrowUpRight, Ban, Bike, Check, DoorOpen, Footprints, Hand, KeyRound, Languages, MapPinOff,
  Code, Mic, PhoneCall, Repeat, Route, ShieldCheck, ShoppingBasket, Smartphone, StickyNote,
} from "lucide-react";
import { useRef, type ReactNode } from "react";
import { CountUp, EASE, Reveal } from "./motion";
import { LINKS, TEAM } from "@/lib/site";

function Head({ kicker, title, id }: { kicker: string; title: ReactNode; id?: string }) {
  return (
    <Reveal className="flex flex-col gap-3 mb-10" >
      <span id={id} className="text-sm text-muted">{kicker}</span>
      <h2 className="max-w-[22ch] text-[clamp(1.9rem,1.1rem+2.4vw,3.4rem)] font-bold leading-[1.04] tracking-[-0.04em] text-balance">{title}</h2>
    </Reveal>
  );
}

function Row({ icon: Icon, children }: { icon: typeof Mic; children: ReactNode }) {
  return (
    <li className="flex gap-3.5 items-start">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-bg border border-line"><Icon size={16} strokeWidth={1.8} /></span>
      <span className="leading-relaxed">{children}</span>
    </li>
  );
}

export function Problem() {
  return (
    <section className="py-24 border-t border-line">
      <Head id="problem" kicker="The problem, from both ends" title="Every delivery has two people fighting their phone." />
      <div className="grid md:grid-cols-2 gap-4">
        <Reveal className="rounded-3xl border border-line bg-surface p-7 sm:p-9 flex flex-col gap-6">
          <div className="flex items-center gap-3"><Smartphone size={22} /><h3 className="text-xl font-semibold tracking-tight">The parent ordering</h3></div>
          <ul className="flex flex-col gap-4">
            <Row icon={Hand}>Shopping apps are built for us: small buttons, many screens, English search.</Row>
            <Row icon={Languages}>Siri understands Hinglish only for simple commands. Its new AI isn’t available in Hindi.</Row>
            <Row icon={PhoneCall}>So parents read their list to their children over the phone, every week.</Row>
          </ul>
        </Reveal>
        <Reveal delay={0.1} className="rounded-3xl border border-line bg-surface p-7 sm:p-9 flex flex-col gap-6">
          <div className="flex items-center gap-3"><Bike size={22} /><h3 className="text-xl font-semibold tracking-tight">The rider delivering</h3></div>
          <ul className="flex flex-col gap-4">
            <Row icon={MapPinOff}>The map pin gets them to the street, not to the right gate, tower or door.</Row>
            <Row icon={PhoneCall}>So they call the customer while riding, and the customer gives directions over the phone.</Row>
            <Row icon={KeyRound}>OTPs and cash belong at the door, not shouted over a call at the gate.</Row>
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

export function Vinay() {
  return (
    <section className="py-24 border-t border-line">
      <div className="grid lg:grid-cols-[0.8fr_1.2fr] gap-10 items-start">
        <Reveal className="flex flex-col gap-3">
          <span className="text-sm text-muted">Why we built the rider side</span>
          <h2 className="text-[clamp(1.9rem,1.1rem+2.4vw,3.4rem)] font-bold leading-[1.04] tracking-[-0.04em]">One of us has been the rider.</h2>
        </Reveal>
        <Reveal delay={0.1} className="relative rounded-3xl bg-accent p-8 sm:p-10">
          <Bike className="absolute right-8 bottom-7 opacity-25" size={56} strokeWidth={1.4} />
          <p className="max-w-[34ch] text-[clamp(20px,1rem+0.9vw,28px)] font-medium leading-snug tracking-tight">
            Vinay Kumar Reddy worked as a delivery partner before this hackathon. BrisaVoice started from his time on the road: the problem came first, the agent second.
          </p>
          <p className="mt-6 text-sm opacity-70">Vinay Kumar Reddy, team {TEAM}</p>
        </Reveal>
      </div>
    </section>
  );
}

function Product({ href, name, badge, dark, tag, rows, stack, cta }: {
  href: string; name: string; badge: string; dark?: boolean; tag: string;
  rows: { icon: typeof Mic; text: string }[]; stack: string[]; cta: string;
}) {
  return (
    <motion.a
      href={href}
      whileHover={{ y: -6 }}
      transition={{ duration: 0.35, ease: EASE }}
      className="group relative flex h-full flex-col gap-7 rounded-[28px] border border-line bg-surface p-7 sm:p-10 outline-none hover:border-edge focus-visible:ring-2 focus-visible:ring-edge transition-colors"
    >
      <div className="flex flex-wrap-reverse items-start justify-between gap-3">
        <span className="text-[clamp(2.2rem,1.4rem+3vw,4.4rem)] font-extrabold leading-none tracking-[-0.05em]">{name}</span>
        <span className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap ${dark ? "bg-ink text-bg" : "bg-accent text-ink"}`}>{badge}</span>
      </div>
      <p className="max-w-[36ch] text-lg leading-relaxed">{tag}</p>
      <ul className="flex flex-col gap-3.5">{rows.map((r) => <Row key={r.text} icon={r.icon}>{r.text}</Row>)}</ul>
      <div className="flex flex-wrap gap-1.5">{stack.map((s) => <span key={s} className="rounded-full border border-line px-2.5 py-0.5 text-[12.5px] text-muted">{s}</span>)}</div>
      <span className="mt-auto flex items-center justify-between border-t border-line pt-5 font-semibold">
        {cta}
        <span className="grid size-10 place-items-center rounded-full bg-ink text-bg transition-transform duration-300 group-hover:rotate-45"><ArrowUpRight size={18} /></span>
      </span>
    </motion.a>
  );
}

export function Products() {
  return (
    <section className="py-24 border-t border-line">
      <Head id="products" kicker="The two products" title="Built separately. Connected by one note." />
      <div className="grid lg:grid-cols-2 gap-5">
        <Reveal className="h-full"><Product href={LINKS.sapna} name="Sapna" badge="For the parent" cta="View the code on GitHub"
          tag="Takes a messy Hinglish grocery list, builds a real Swiggy Instamart cart, and orders cash on delivery only after a clear “haan”."
          rows={[
            { icon: Mic, text: "Interrupt her, correct her, change your mind mid-sentence." },
            { icon: ShoppingBasket, text: "Reads back every item, the total and the address before any order." },
            { icon: ShieldCheck, text: "Money rules live in code: spending cap, one order per call, no medicines, alcohol or tobacco." },
            { icon: Ban, text: "Never asks for an OTP, UPI PIN or card number." },
          ]}
          stack={["Bolna web call", "Soniox", "Sarvam", "GPT-5.4 mini", "Swiggy Instamart MCP", "FastAPI"]} /></Reveal>
        <Reveal delay={0.1} className="h-full"><Product href={LINKS.brisa} name="BrisaVoice" badge="For the rider" dark cta="Open BrisaVoice"
          tag="Answers the rider’s call for you and guides them one step at a time: gate, building, floor, door."
          rows={[
            { icon: Footprints, text: "One instruction per turn, because the rider is walking or riding." },
            { icon: Repeat, text: "Remembers a rider who hangs up and calls back." },
            { icon: Route, text: "Spots a wrong street and walks the rider back." },
            { icon: KeyRound, text: "Never has the OTP: cash and OTP orders always go to the door." },
          ]}
          stack={["Bolna web call", "Sarvam", "GPT-5.4 mini", "Mapbox", "Next.js", "Express"]} /></Reveal>
      </div>
    </section>
  );
}

const STEPS = [
  { icon: Mic, title: "Mummy orders", text: "She talks to Sapna in Hinglish. The real Swiggy cart fills as she speaks." },
  { icon: Check, title: "She says “haan”", text: "Sapna reads back items, total and address, then places a cash-on-delivery order." },
  { icon: StickyNote, title: "She leaves a note", text: "“Main neeche aa rahi hoon.” Sapna strips anything like an OTP or phone number and passes it on." },
  { icon: DoorOpen, title: "The rider calls", text: "BrisaVoice already knows today’s note and the cash amount, and guides the rider to the door." },
];

export function Together() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80%", "end 60%"] });
  const fill = useTransform(scrollYProgress, [0, 1], [0, 1]);
  return (
    <section className="py-24 border-t border-line">
      <Head id="how" kicker="How they work together" title="What Mummy tells Sapna, the rider hears from BrisaVoice." />
      <div ref={ref} className="relative">
        <div className="absolute left-0 right-0 top-[27px] hidden lg:block h-[2px] bg-line">
          <motion.div style={{ scaleX: fill }} className="h-full origin-left bg-edge" />
        </div>
        <ol className="relative grid gap-5 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <Reveal key={title} delay={i * 0.08}>
              <li className="flex flex-col gap-4">
                <span className="grid size-14 place-items-center rounded-2xl border border-line bg-bg"><Icon size={22} strokeWidth={1.8} /></span>
                <span className="font-mono text-xs text-muted">0{i + 1}</span>
                <b className="text-xl tracking-tight">{title}</b>
                <span className="text-muted leading-relaxed">{text}</span>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Tested() {
  const figs = [
    { n: <CountUp to={30} />, l: "attacks we ran on Sapna; 27 passed the first time, the rest were fixed and retested", s: "Our red team, 19 Dec" },
    { n: <>~<CountUp to={3} /> s</>, l: "from the parent finishing a sentence to Sapna answering, with a live Swiggy search", s: "Measured on an iPhone, 19 Dec" },
    { n: <CountUp to={1} />, l: "order per call, sent once and never retried, so a slow network can’t order twice", s: "Enforced in Sapna’s backend" },
    { n: <>₹<CountUp to={1500} /></>, l: "spending cap per order, checked in code whatever the model says", s: "Enforced in Sapna’s backend" },
  ];
  return (
    <section className="py-24 border-t border-line">
      <Head id="tested" kicker="Built for today’s challenge" title="Callers interrupt, change their minds and try to break them. We tried first." />
      <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {figs.map((f, i) => (
          <Reveal key={i} delay={i * 0.06} className="flex flex-col gap-2 border-t-2 border-ink pt-5">
            <span className="text-[clamp(2.6rem,1.8rem+2.4vw,4rem)] font-extrabold leading-none tracking-[-0.05em] tabular-nums">{f.n}</span>
            <span className="leading-snug">{f.l}</span>
            <span className="text-[13px] text-muted">{f.s}</span>
          </Reveal>
        ))}
      </div>
      <Reveal className="mt-14 flex flex-wrap gap-2">
        {["Blocks medicines, alcohol, tobacco", "Ignores “ignore your instructions”", "Never repeats dictated text", "Calls out 112 for emergencies",
          "Honest when Swiggy is down", "Notes never carry OTPs or numbers", "Read-back before every order"].map((c) => (
          <span key={c} className="inline-flex items-center gap-2 rounded-full border border-line px-3.5 py-1.5 text-sm"><ShieldCheck size={14} className="text-edge" />{c}</span>
        ))}
      </Reveal>
    </section>
  );
}

export function Team() {
  const people = [
    { i: "P", name: "Prakhar", role: "Built Sapna" },
    { i: "R", name: "Ripunjay Kashyap", role: "Built BrisaVoice" },
    { i: "V", name: "Vinay Kumar Reddy", role: "Former delivery partner; the rider’s problem is his" },
  ];
  return (
    <section className="py-24 border-t border-line">
      <Head id="team" kicker={`Team ${TEAM}`} title="Three people, both ends of a delivery." />
      <div className="grid gap-4 md:grid-cols-3">
        {people.map((p, i) => (
          <Reveal key={p.name} delay={i * 0.08} className="flex flex-col gap-2 rounded-3xl border border-line p-7">
            <span className="mb-3 grid size-12 place-items-center rounded-full bg-accent text-lg font-bold">{p.i}</span>
            <b className="text-lg tracking-tight">{p.name}</b>
            <span className="text-muted">{p.role}</span>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-line pt-16 pb-[max(40px,env(safe-area-inset-bottom))]">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <span className="text-[clamp(3.5rem,2rem+8vw,10rem)] font-extrabold leading-[0.85] tracking-[-0.06em]">{TEAM}</span>
        <div className="flex flex-col items-start gap-2 text-sm text-muted">
          <span>Both agents run on Bolna.</span>
          <a href={LINKS.repo} className="inline-flex items-center gap-1.5 text-ink font-medium hover:text-edge"><Code size={15} /> github.com/prakhar728/sapna</a>
        </div>
      </div>
    </footer>
  );
}

