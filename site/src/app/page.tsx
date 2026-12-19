import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import Marquee from "@/components/Marquee";
import { Footer, Problem, Products, Team, Tested, Together, Vinay } from "@/components/Sections";

export default function Page() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Marquee />
        <div className="wrap">
          <Problem />
          <Vinay />
          <Products />
          <Together />
          <Tested />
          <Team />
        </div>
      </main>
      <div className="wrap"><Footer /></div>
    </>
  );
}
