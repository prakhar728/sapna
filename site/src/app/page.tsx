import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import Marquee from "@/components/Marquee";
import { Footer, Problem, Products, Team, Tested, Together, Vinay } from "@/components/Sections";

export default function Page() {
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-[1320px] px-5 sm:px-10">
        <Hero />
      </main>
      <Marquee />
      <main className="mx-auto max-w-[1320px] px-5 sm:px-10">
        <Problem />
        <Vinay />
        <Products />
        <Together />
        <Tested />
        <Team />
        <Footer />
      </main>
    </>
  );
}
