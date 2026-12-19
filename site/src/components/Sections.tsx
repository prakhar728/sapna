import {
  ArrowUpRight, Ban, Bike, Footprints, Hand, KeyRound, Languages, MapPinOff,
  Code, Mic, PhoneCall, Repeat, Route, ShieldCheck, ShoppingBasket, Smartphone,
} from "lucide-react";
import type { ReactNode } from "react";
import { Reveal } from "./motion";
import { LINKS, TEAM } from "@/lib/site";
import { Rider } from "./Street";
import { BrisaArt, SapnaArt } from "./ProductArt";
export { default as Together } from "./Handoff";

function Head({ kicker, title }: { kicker: string; title: ReactNode }) {
  return <Reveal className="section-head">
    <p className="kicker">{kicker}</p>
    <h2>{title}</h2>
  </Reveal>;
}

function Row({ icon: Icon, children }: { icon: typeof Mic; children: ReactNode }) {
  return <li className="feature"><Icon size={19} strokeWidth={1.7}/><span>{children}</span></li>;
}

export function Problem() {
  return (
    <section className="block-space problem" id="problem">
      <Head kicker="The problem" title="Why does one delivery take so many calls?" />
      <div className="grid md:grid-cols-2 gap-10 md:gap-20">
        <Reveal>
          <h3><Smartphone/>The parent ordering</h3>
          <ul>
            <Row icon={Hand}>Small buttons, English search and screen after screen make a simple grocery run hard.</Row>
            <Row icon={Languages}>A Hinglish shopping list can change halfway through a sentence. A simple voice command won’t cover it.</Row>
            <Row icon={PhoneCall}>So parents call their children and read out the list.</Row>
          </ul>
        </Reveal>
        <Reveal delay={0.08}>
          <h3><Bike/>The rider delivering</h3>
          <ul>
            <Row icon={MapPinOff}>The pin gets the rider to the street. Which gate, tower and floor is it?</Row>
            <Row icon={PhoneCall}>The rider calls for directions. The customer has to pick up and talk them through each turn.</Row>
            <Row icon={KeyRound}>Cash and OTPs need to stay at the door.</Row>
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

export function Vinay() {
  return (
    <section className="vinay">
      <div>
        <p className="kicker">Why we built the rider side</p>
        <h2>One of us has been the rider.</h2>
        <p><b>Vinay Kumar Reddy</b> worked as a delivery partner before this hackathon. His experience finding the right gate and door inspired BrisaVoice.</p>
      </div>
      <div className="road"><Rider/></div>
    </section>
  );
}

function Product({ href, name, badge, dark, tag, rows, stack, cta }: {
  href: string; name: string; badge: string; dark?: boolean; tag: string;
  rows: { icon: typeof Mic; text: string }[]; stack: string[]; cta: string;
}) {
  return (
    <a href={href} className="product">
      {dark ? <BrisaArt/> : <SapnaArt/>}
      <div className="product-copy">
        <p className="kicker">{badge}</p>
        <h3>{name}</h3>
        <p className="product-tag">{tag}</p>
        <ul>{rows.map(r => <Row key={r.text} icon={r.icon}>{r.text}</Row>)}</ul>
        <p className="stack">{stack.join(" · ")}</p>
        <span className="product-link">{cta}<ArrowUpRight size={21}/></span>
      </div>
    </a>
  );
}

export function Products() {
  return (
    <section className="block-space" id="products">
      <Head kicker="The two products" title="Meet Sapna and BrisaVoice." />
      <div className="grid lg:grid-cols-2 gap-6">
        <Reveal className="h-full"><Product href={LINKS.sapna} name="Sapna" badge="For the parent" cta="View the code on GitHub"
          tag="Turns a Hinglish grocery list into a real Swiggy Instamart cart. Orders cash on delivery only after a clear “haan”."
          rows={[
            { icon: Mic, text: "Handles interruptions and mid-sentence corrections." },
            { icon: ShoppingBasket, text: "Reads back every item, the total and the address before any order." },
            { icon: ShieldCheck, text: "Code enforces a spending cap and one order per call. It blocks medicines, alcohol and tobacco." },
            { icon: Ban, text: "Never asks for an OTP, UPI PIN or card number." },
          ]}
          stack={["Bolna web call", "Soniox", "Sarvam", "GPT-5.4 mini", "Swiggy Instamart MCP", "FastAPI"]} /></Reveal>
        <Reveal delay={0.1} className="h-full"><Product href={LINKS.brisa} name="BrisaVoice" badge="For the rider" dark cta="Open BrisaVoice"
          tag="Answers the delivery rider’s call and guides them from the gate to the building, floor and door."
          rows={[
            { icon: Footprints, text: "One instruction per turn, because the rider is walking or riding." },
            { icon: Repeat, text: "Remembers a rider who hangs up and calls back." },
            { icon: Route, text: "Spots a wrong street and walks the rider back." },
            { icon: KeyRound, text: "Never gets the OTP. Cash and OTP orders always go to the door." },
          ]}
          stack={["Bolna web call", "Sarvam", "GPT-5.4 mini", "Mapbox", "Next.js", "Express"]} /></Reveal>
      </div>
    </section>
  );
}

export function Tested() {
  const figs = [
    { n: "30", l: "attacks on Sapna. She passed 27 on the first try. We fixed and retested the rest.", s: "Our red team, 19 Dec" },
    { n: "~3 s", l: "from the parent finishing a sentence to Sapna answering, with a live Swiggy search", s: "Measured on an iPhone, 19 Dec" },
    { n: "1", l: "order per call. Sapna never retries an order, even on a slow network.", s: "Enforced in Sapna’s backend" },
    { n: "₹1,500", l: "spending cap per order. The model can’t override it.", s: "Enforced in Sapna’s backend" },
  ];
  return (
    <section className="block-space tested" id="tested">
      <Head kicker="Testing Sapna" title="We tried first." />
      <p className="text-lg text-muted mb-12">What happens when callers interrupt, change their minds or try to break the rules?</p>
      <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {figs.map((f, i) => (
          <Reveal key={i} delay={i * 0.06} className="flex flex-col gap-2 border-t border-line pt-5">
            <span className="text-[clamp(2.6rem,1.8rem+2.4vw,4rem)] font-semibold leading-none tracking-[-0.05em] tabular-nums">{f.n}</span>
            <span className="leading-snug">{f.l}</span>
            <span className="text-[13px] text-muted">{f.s}</span>
          </Reveal>
        ))}
      </div>
      <Reveal className="mt-10 flex flex-wrap gap-2">
        {["Blocks medicines, alcohol, tobacco", "Ignores “ignore your instructions”", "Never repeats dictated text", "Calls out 112 for emergencies",
          "Honest when Swiggy is down", "Notes never carry OTPs or numbers", "Read-back before every order"].map((c) => (
          <span key={c} className="inline-flex items-center gap-2 rounded-full border border-line px-3.5 py-1.5 text-sm"><ShieldCheck size={14} className="text-blue shrink-0" />{c}</span>
        ))}
      </Reveal>
    </section>
  );
}

export function Team() {
  const people = [
    { i: "P", name: "Prakhar Ojha", role: "Built Sapna", gh: "prakhar728" },
    { i: "R", name: "Ripunjay Kashyap", role: "Built BrisaVoice", gh: "ripunjay-kashyap" },
    { i: "V", name: "Vinay Kumar Reddy", role: "Former delivery partner", gh: "Vinaykumarreddy467" },
  ];
  return (
    <section className="block-space" id="team">
      <Head kicker="The team" title={`Meet ${TEAM}.`} />
      <div className="grid gap-4 md:grid-cols-3">
        {people.map((p, i) => (
          <Reveal key={p.name} delay={i * 0.08} className="person">
            <span className="avatar">{p.i}</span>
            <b className="text-xl tracking-tight">{p.name}</b>
            <span className="text-muted">{p.role}</span>
            {p.gh && (
              <a href={`https://github.com/${p.gh}`} className="gh" aria-label={`${p.name} on GitHub`}>
                github.com/{p.gh} <ArrowUpRight size={15} />
              </a>
            )}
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
        <span className="text-[clamp(3.5rem,2rem+8vw,10rem)] font-semibold leading-[0.85] tracking-[-0.06em]">{TEAM}</span>
        <div className="flex flex-col items-start gap-2 text-sm text-muted">
          <span>Both agents run on Bolna.</span>
          <a href={LINKS.repo} className="inline-flex items-center min-h-11 gap-1.5 text-ink font-medium hover:text-blue"><Code size={15} /> {LINKS.repo.replace("https://", "")}</a>
        </div>
      </div>
    </footer>
  );
}

