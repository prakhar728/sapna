import { Mic } from "lucide-react";

export function SapnaArt() {
  return <div className="demo-art sapna-art" aria-hidden>
    <div className="mini-phone">
      <div className="flex items-center gap-2 font-semibold text-sm"><Mic size={15}/> Sapna</div>
      <svg className="mini-orb" viewBox="-110 -110 220 220" fill="none">
        {Array.from({length:48},(_,i)=>
          <ellipse key={i} rx={93+10*Math.sin(i*Math.PI/6)} ry="58" transform={`rotate(${i*3.75})`} stroke="var(--blue)" strokeWidth="1.15"/>)}
        <circle r="53" fill="var(--wash)"/>
        <text y="20" textAnchor="middle" fill="var(--blue-text)" fontSize="60" fontWeight="600">स</text>
      </svg>
      <span lang="hi">बोलिए, मैं सुन रही हूँ</span>
    </div>
  </div>;
}
