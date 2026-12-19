import { MapPin, Mic, PhoneCall } from "lucide-react";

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

export function BrisaArt() {
  return <div className="demo-art brisa-art" aria-hidden>
    <svg className="map" viewBox="0 0 560 240" preserveAspectRatio="none" fill="none">
      <g transform="rotate(-12 280 130)" stroke="var(--paper)" strokeWidth="9">
        {Array.from({length:6},(_,i)=><path key={i} d={`M-80 ${i*70-40}h720`}/>)}
        {Array.from({length:9},(_,i)=><path key={i} d={`M${i*85-50} -90v450`}/>)}

      </g>
      <path d="M150 250L122 134L442 67" stroke="var(--blue)" strokeWidth="5" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
    </svg>
    <MapPin className="map-pin" fill="var(--blue)" stroke="var(--paper)" size={46}/>
    <div className="call-label"><PhoneCall size={20}/><div>BrisaVoice<div className="text-sm font-normal text-muted">Rider calling</div></div></div>
  </div>;
}
