const PHRASES = [
  "do kilo pyaaz… nahi, ek kilo", "और कुछ?", "Amul Gold, aadha litre", "ऑर्डर कर दूँ?", "haan, order kar do",
  "hamesha wala saaman", "aur ek Maggi bhi", "tamatar hata do", "beer daal do → no", "Aashirvaad atta, paanch kilo",
];

export default function Marquee() {
  const row = [...PHRASES, ...PHRASES];
  return (
    <div className="relative overflow-hidden border-y border-line py-5 [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]" aria-hidden>
      <div className="marquee flex w-max whitespace-nowrap text-[clamp(18px,1rem+0.8vw,26px)] font-medium tracking-tight">
        {row.map((p, i) => (
          <span key={i} className="flex items-center gap-9 pr-9">
            <span className={(i % PHRASES.length) % 3 === 1 ? "text-muted" : ""}>{p}</span>
            <span className="size-1.5 rounded-full bg-blue" />
          </span>
        ))}
      </div>
    </div>
  );
}
