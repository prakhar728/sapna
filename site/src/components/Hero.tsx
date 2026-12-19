import { ArrowUpRight, AudioLines } from "lucide-react";
import Scene from "./Scene";
import Street, { Rider } from "./Street";
import { LINKS } from "@/lib/site";

export default function Hero() {
  return (
    <section className="hero">
      <div className="wrap hero-copy">
        <p className="inline-flex items-center gap-2 text-sm font-medium">
          <AudioLines size={20} className="text-blue"/> Bolna × WeMakeDevs Voice AI Mixer
        </p>
        <h1>Two voice agents. <strong>One delivery.</strong></h1>
        <p className="intro">
          Mummy orders groceries in Hinglish with Sapna. BrisaVoice passes her note to the rider and guides them to her door.
        </p>
        <div className="flex justify-center gap-3">
          <a href={LINKS.sapna} className="cta primary">Meet Sapna <ArrowUpRight size={18}/></a>
          <a href={LINKS.brisa} className="cta">Meet BrisaVoice <ArrowUpRight size={18}/></a>
        </div>
      </div>
      <Scene><Street/><div className="ride"><Rider/></div></Scene>
    </section>
  );
}
