// The street is built from reusable SVG layers so the storefronts can move
// to the edges on narrow screens without scaling down the rider.
function Plant({x,y,flip=false}:{x:number;y:number;flip?:boolean}) {
  return <g transform={`translate(${x} ${y}) scale(${flip?-1:1} 1)`}>
    <path fill="var(--paper)" d="M-12-18H12L9 0H-9Z"/>
    <path d="M-11-13H11M0-18Q-2-41 15-48M-3-18Q-8-44-20-41M3-18Q6-32 21-30"/>
    <path fill="currentColor" d="M0-26Q-7-50 16-50Q16-39 0-26M-5-26Q-18-26-22-42Q-8-43-5-26M5-22Q8-36 24-31Q17-22 5-22"/>
  </g>;
}

function Tree({x,y,scale=1}:{x:number;y:number;scale?:number}) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path fill="var(--wash)" d="M-4-33C-19-19-40-32-36-47C-62-51-60-81-47-90C-51-109-38-122-26-123C-21-159 26-151 28-125C46-124 55-98 43-88C65-67 55-39 33-42C27-30 12-27-4-33Z"/>
    <path d="M-2 0L1-109M-1-45L-30-75M0-66L24-93M-17-61L-19-88M-5 0H4M-37-99Q-31-110-24-109M26-64Q38-65 37-77"/>
    <path d="M-12-112q-11 1-10-9q8-1 10 9M13-56q1-11 12-9q-3 9-12 9" fill="currentColor"/>
  </g>;
}

export function Rider() {
  return (
    <svg viewBox="0 0 204 156" aria-hidden="true" className="courier" fill="none" stroke="var(--drawing)" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="104" cy="149" rx="92" ry="4" stroke="none" fill="var(--drawing)" opacity=".13"/>
      <path d="M5 73H22M2 84H15M10 103H23M42 52H56" stroke="var(--blue)" />
      {[54,163].map(x=><g key={x}>
        <circle cx={x} cy="127" r="20" fill="#161f31" stroke="#161f31"/>
        <circle cx={x} cy="127" r="11" fill="#f9fbff" stroke="#a1b6d6"/>
        <circle cx={x} cy="127" r="4" fill="#161f31" stroke="#161f31"/>
      </g>)}
      <g stroke="#13243e">
        <path fill="#1674ff" d="M34 82H90L110 116H130Q144 100 137 75L152 71Q169 93 150 114L137 129H91L78 122H23Q20 101 34 82Z"/>
        <path fill="#fff" d="M30 88L47 87L40 97H27Z"/>
        <path fill="#1674ff" d="M135 111Q159 84 189 116L179 121Q158 112 143 120Z"/>
        <path fill="#d4e6ff" d="M158 111L167 127L161 131L151 115Z"/>
        <path fill="#13243e" d="M31 79Q32 73 48 73H98Q107 75 102 84H35Z"/>
        <path fill="#1674ff" d="M133 61Q149 53 157 61L161 74L143 78L132 70Z"/>
        <path fill="white" d="M151 60L160 59L163 71H156Z"/>
        <path d="M39 111H68M52 104H75M145 60L139 45"/>
        <ellipse cx="137" cy="42" rx="5" ry="6" fill="white"/>
        <rect x="22" y="35" width="49" height="41" rx="5" fill="#1674ff"/>
        <path d="M22 43H71M30 44V75M63 44V75"/>
        <path stroke="white" strokeWidth="3" d="M38 58V61M44 54V65M50 51V68M56 56V63"/>
        <path fill="#13243e" d="M76 66Q68 81 91 84L111 86L104 111L117 112L128 82Q131 70 101 66Z"/>
        <path d="M92 75L118 81L112 102" stroke="#8193ae"/>
        <path fill="white" d="M104 108L115 110L126 114Q129 120 120 119H101Z"/>
        <path fill="#1674ff" d="M71 66Q77 33 95 28L110 36L104 70Q86 74 71 66Z"/>
        <path fill="#ffd5ba" d="M94 21L92 32L104 39L109 32Q119 36 119 23L123 22L117 11Z"/>
        <path fill="#1674ff" d="M88 28C78 8 96-3 111 5Q121 9 122 17L107 19L103 30Z"/>
        <path fill="#13243e" d="M106 18L125 14L127 18L112 20M103 28L108 32L106 35Z"/>
        <circle cx="114" cy="22" r="1" stroke="none" fill="#13243e"/>
        <path d="M89 16Q91 8 102 8M81 55L86 43" stroke="white"/>
        <path fill="#ffd5ba" d="M108 47L120 60L135 59Q146 54 146 65L117 70Q113 71 99 55Z"/>
        <path fill="#1674ff" d="M92 47Q92 34 104 38L115 49L103 59L95 53"/>
      </g>
    </svg>
  );
}

function Shop() {
  return <g>
    <path fill="var(--paper)" d="M-10 315V67H163V112H249V315Z"/>
    <path d="M0 59H171V69H0M44 59V34H116V59M51 34V17Q79 8 109 17V34M52 22H108M52 27H108M133 59V21M115 27H152M124 34H144"/>
    <path fill="var(--wash)" d="M0 99H181V109H0M21 99V78H56V99M92 99V78H126V99"/>
    <path d="M39 78V99M109 78V99M185 100H240V111H185ZM197 100V111M224 100V111"/>
    <rect x="-6" y="110" width="261" height="48" fill="var(--paper)"/>
    <text x="122" y="145" fill="currentColor" stroke="none" textAnchor="middle" fontWeight="650" fontSize="29" lang="hi">किराना स्टोर</text>
    <path fill="var(--wash)" d="M10 193H232V315H10Z"/>
    <path d="M30 205H144V263H30ZM30 234H144M167 205H220V314H167ZM174 214H213V266H174ZM180 278V289M14 315V197M228 315V197"/>
    {[34,55,76,97,118].map((x,i)=><g key={x} transform={`translate(${x} 0)`}>
      <path fill="var(--paper)" d="M0 233V217L4 211H12L16 217V233ZM0 220H16M1 262V244H16V262Z"/>
      <path d="M4 250H13" strokeWidth="4" stroke={i%2?"var(--blue)":"currentColor"}/>
    </g>)}
    {Array.from({length:12},(_,i)=><path key={i} d={`M${i*22-7} 158h22l9 29q-11 18-22 0Z`} fill={i%2?"var(--paper)":"var(--blue)"}/>)}
    <path fill="var(--paper)" d="M12 281H141V315H12Z"/>
    {[20,65,106].map(x=><g key={x} transform={`translate(${x} 0)`}>
      <path d="M0 280Q-5 266 10 270Q18 256 25 269Q41 266 36 281Z" fill="var(--wash)"/>
      <path d="M1 299L33 289M1 289L33 299M1 305H33"/>
    </g>)}
    <Plant x={248} y={315}/><Tree x={303} y={315} scale={.86}/>
  </g>;
}

function Flats() {
  return <g>
    <path fill="var(--paper)" d="M1180 314V63H1272V30H1450V314Z"/>
    <path fill="var(--wash)" d="M1172 56H1285V65H1172ZM1264 22H1445V31H1264Z"/>
    <path d="M1300 22V8H1420V22M1311 8V22M1374 8V22M1225 55V24M1225 38q-26 0-26-19Z"/>
    {[78,153,228].map((y,i)=><g key={y} transform={`translate(0 ${y})`}>
      {[1197,1290,1384].map(x=><g key={x}>
        <path d={`M${x} 0h48v48h-48ZM${x+24} 0v48`} fill="var(--wash)"/>
        <path d={`M${x+5} 6h14v26h-14Z`} fill="currentColor" opacity=".52"/>
      </g>)}
      <Plant x={i===1?1368:1263} y={49} flip={i===2}/>
      <path d="M1175 28H1440M1175 28V49M1278 28V49M1281-12H1440M1281-12V-32" />
      {Array.from({length:19},(_,i)=><path key={i} d={`M${1182+14*i} 28v21`}/>)}
      <path d="M1168 49H1440V58H1168Z" fill="var(--paper)"/>
    </g>)}
    <Tree x={1139} y={315} scale={1.23}/>
    <path d="M1088 314V267H1055V314M1094 266H1049V258H1094ZM1090 277H1285V315H1090Z" fill="var(--paper)"/>
    {Array.from({length:19},(_,i)=><path key={i} d={`M${1100+i*10} 279v36`}/>)}
    <path fill="var(--paper)" d="M1285 314V213H1388V314M1277 213H1396V203H1277Z"/>
    <path fill="var(--blue)" d="M1301 315V235H1371V315Z"/>
    <path stroke="var(--paper)" d="M1336 236V314M1327 274V281M1345 274V281"/>
    <Plant x={1412} y={314} flip/>
  </g>;
}

export default function Street() {
  return (
    <svg viewBox="0 0 1440 360" className="street" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g className="distant">
        {Array.from({length:22},(_,i)=>{
          const h=49+(i*47)%81;
          return <g key={i} transform={`translate(${i*70-30} ${316-h})`}>
            <path d={`M0 ${h}V0H79V${h}M20 0V-11H51V0M-4 5H81`} fill="var(--paper)"/>
            {Array.from({length:Math.floor(h/24)},(_,j)=><path key={j} d={`M10 ${15+j*22}h11v10H10Zm22 0h11v10H32Zm22 0h11v10H54Z`} fill="currentColor" stroke="none"/>)}
          </g>;
        })}
        <path d="M249 80h144m-127-1q1-22 27-16c6-37 50-30 54-5q25-6 30 21M983 139h135m-119-1q1-20 24-17c14-43 56-18 55 0q23-3 26 17"/>
        <path d="M329 315V190q0-26 30-26h15m-17 5h20M1004 315V185q0-26-30-26h-15m-5 5h21" strokeWidth="3"/>
      </g>
      <g className="buildings">
        <path d="M128 29Q236 112 409 116M126 32Q242 135 401 116M1120 85Q1220 83 1344 10"/>
        <path d="M350 111q-14-16-19-9q-3 10 19 9l6 3M367 113q19-21 20-7q0 8-20 7l-6 1" fill="currentColor"/>
        <path d="M1036 63q10-4 14 4q4-10 14-9M1064 45q10-2 14 6q5-10 15-8"/>
        <Shop/><Flats/>
      </g>
      <path d="M0 316H1440M0 324H1440M24 343H129M200 343H289M369 343H456M946 343H1029M1111 343H1203M1296 343H1407" opacity=".55"/>
    </svg>
  );
}
