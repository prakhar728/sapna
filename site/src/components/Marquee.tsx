const PHRASES = [
  "do kilo pyaaz… nahi, ek kilo", "गेट किधर है?", "Amul Gold, aadha litre", "OTP door पे मिलेगा", "haan, order kar do",
  "guard ke paas ruko", "aur ek Maggi bhi", "दूसरी building, पीछे वाली", "beer daal do → no", "main neeche aa rahi hoon",
];

export default function Marquee() {
  const row = [...PHRASES, ...PHRASES];
  return (
    <div className="relative overflow-hidden border-y border-line py-5 [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]" aria-hidden>
      <div className="marquee flex w-max gap-10 whitespace-nowrap text-[clamp(18px,1rem+0.8vw,26px)] font-semibold tracking-tight">
        {row.map((p, i) => (
          <span key={i} className="flex items-center gap-10">
            <span className={i % 3 === 1 ? "text-muted" : ""}>{p}</span>
            <span className="size-2 rounded-full bg-edge" />
          </span>
        ))}
      </div>
    </div>
  );
}
