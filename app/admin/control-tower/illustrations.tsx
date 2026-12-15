const ink = '#113b3d';
const sage = '#82988b';
const lime = '#dff581';
const paper = '#f4f5ed';
const line = '#506964';

function Wheel({ x, y, r = 9 }: { x: number; y: number; r?: number }) {
  return <g><circle cx={x} cy={y} r={r} fill={ink} /><circle cx={x} cy={y} r={r * .4} fill={paper} stroke={sage} /></g>;
}

function Container({ x, y, width = 100, height = 42, fill = sage }: { x: number; y: number; width?: number; height?: number; fill?: string }) {
  return <g>
    <rect x={x} y={y} width={width} height={height} rx="1.5" fill={fill} stroke={ink} />
    {[.1, .2, .3, .4, .5, .6, .7, .8, .9].map(p => <path key={p} d={`M${x + width * p} ${y + 5}v${height - 10}`} stroke={ink} opacity=".35" strokeWidth="1.2" />)}
    <path d={`M${x + 3} ${y + 3}h${width - 6}M${x + 3} ${y + height - 3}h${width - 6}`} stroke={paper} opacity=".6" strokeWidth="1" />
    <path d={`M${x + width - 20} ${y + 1}v${height - 2}M${x + width - 11} ${y + 6}v${height - 12}`} stroke={ink} strokeWidth="1.2" />
    <rect x={x + width - 13} y={y + height / 2 - 2} width="4" height="4" fill={lime} stroke={ink} strokeWidth="1" />
  </g>;
}

function Forklift({ x, y, reverse = false }: { x: number; y: number; reverse?: boolean }) {
  return <g transform={`translate(${x} ${y}) ${reverse ? 'translate(66 0) scale(-1 1)' : ''}`}>
    <path d="M7 33V17h25v20h17v10H6V36Z" fill={sage} stroke={ink} />
    <path d="M11 17V3h27v34M6 3h34M35 3l8 34" fill="none" stroke={ink} strokeWidth="2.5" />
    <path d="M24 35v-9h9M24 26l-4-6M33 19l4 5" fill="none" stroke={ink} strokeWidth="2.5" />
    <path d="M49 0v45h15M54 0v40h12" fill="none" stroke={ink} strokeWidth="3" />
    <path d="M5 35h13v9H5" fill={lime} stroke={ink} />
    <Wheel x={15} y={47} r={7} /><Wheel x={40} y={47} r={9} />
    <path d="M9 12h9M8 21h7" stroke={paper} strokeWidth="2" />
  </g>;
}

function VanBox({ x, y, width = 62, height = 40 }: { x: number; y: number; width?: number; height?: number }) {
  return <g>
    <path d={`M${x} ${y + 6}l8-6h${width - 8}v${height - 6}l-8 6h-${width - 8}Z`} fill={paper} stroke={ink} />
    <path d={`M${x} ${y + 6}h${width - 8}l8-6M${x + width - 8} ${y + 6}v${height - 6}`} fill="none" stroke={ink} />
    <path d={`M${x + 7} ${y + 11}h${width - 22}v${height - 16}H${x + 7}Z`} fill={sage} stroke={ink} />
    <path d={`M${x + 11} ${y + 16}h${width - 30}M${x + 11} ${y + 21}h${width - 30}M${x + 11} ${y + 26}h${width - 30}`} stroke={paper} opacity=".5" strokeWidth="1" />
    <rect x={x + width - 19} y={y + height - 13} width="6" height="3" fill={lime} />
  </g>;
}

function StageScene({ stage }: { stage: string }) {
  switch (stage) {
    case 'manufacturing':
      return <g>
        <path d="M28 86V42l34-16v16l34-16v16l34-16v60Z" fill={sage} stroke={ink} />
        <path d="M128 86V43h40v43" fill={paper} stroke={ink} />
        <path d="M147 43V14h13v29M145 14h17" fill={ink} stroke={ink} />
        <path d="M152 8c-9-7-18 2-24-5M162 6c9-8 17 0 23-6" fill="none" stroke={sage} strokeWidth="3" />
        {[38, 68, 98].map(x => <g key={x}><rect x={x} y="51" width="19" height="15" fill={lime} stroke={ink} /><path d={`M${x + 9.5} 51v15M${x} 58.5h19`} stroke={ink} strokeWidth="1" /></g>)}
        <path d="M40 86V73h35v13M45 73v13M51 73v13M57 73v13M63 73v13M69 73v13" fill={paper} stroke={ink} strokeWidth="1.2" />
        <rect x="138" y="55" width="20" height="31" fill={ink} /><path d="M141 59h14M141 64h14M141 69h14M141 74h14" stroke={sage} strokeWidth="1" />
        <path d="M23 88h151M28 42h102" stroke={ink} /><path d="M20 94h158" stroke={sage} />
      </g>;
    case 'filling':
      return <g>
        <Container x={91} y={27} width={87} height={57} />
        <path d="M91 28L72 38v47l19-1M91 29v55" fill={ink} stroke={ink} />
        <path d="M75 41l12-7v43l-12 5Z" fill={sage} stroke={paper} strokeWidth="1" />
        <rect x="68" y="60" width="21" height="21" fill={lime} stroke={ink} /><path d="M78 60v21M68 69h21" stroke={ink} strokeWidth="1" />
        <Forklift x={9} y={37} />
        <path d="M87 87h95M10 95h172" stroke={sage} /><path d="M111 18h42m-7-5 7 5-7 5" fill="none" stroke={ink} />
      </g>;
    case 'origin':
      return <g>
        <Container x={18} y={27} width={106} height={48} />
        <path d="M124 46h29l18 19v19h-47Z" fill={ink} stroke={ink} />
        <path d="M130 51h20l12 14h-32Z" fill={paper} stroke={sage} /><path d="M147 52v12M131 69h8" stroke={sage} />
        <path d="M17 76h110v8H17ZM165 74h9v9h-9" fill={sage} stroke={ink} />
        <Wheel x={38} y={84} /><Wheel x={59} y={84} /><Wheel x={145} y={84} />
        <path d="M171 68h4v6h-4" fill={lime} stroke={ink} /><path d="M13 95h173M16 18h58M29 12h45" stroke={sage} />
      </g>;
    case 'forwarder':
      return <g>
        <path d="M39 17h56l12 13v58H39Z" fill={paper} stroke={ink} /><path d="M95 17v13h12" fill={sage} stroke={ink} />
        <path d="M49 35h33M49 41h41M49 47h27" stroke={sage} strokeWidth="2" />
        <path d="M27 33h49v58H27Z" fill={sage} stroke={ink} /><path d="M36 43h30M36 49h30M36 55h17" stroke={paper} />
        <rect x="35" y="66" width="32" height="15" rx="2" fill={paper} stroke={ink} /><path d="M40 71h22M40 76h14" stroke={ink} strokeWidth="1" />
        <path d="M100 45h47l18 15v26h-65Z" fill={ink} stroke={ink} /><path d="M104 49h39v20h-39Z" fill={sage} stroke={paper} strokeWidth="1" />
        <path d="M149 51l11 11h-11Z" fill={lime} stroke={sage} /><path d="M107 54v10M114 54v10M121 54v10M128 54v10M135 54v10" stroke={ink} strokeWidth="1" />
        <Wheel x={113} y={86} r={7} /><Wheel x={153} y={86} r={7} />
        <path d="M119 24h39v15m-5-5 5 5 5-5M17 96h165" stroke={sage} fill="none" /><path d="M119 21v6M128 21v6M137 21v6" stroke={sage} />
      </g>;
    case 'ocean':
      return <g>
        <Container x={45} y={47} width={39} height={21} fill={sage} /><Container x={85} y={47} width={39} height={21} fill={lime} /><Container x={125} y={47} width={39} height={21} fill={sage} />
        <Container x={65} y={25} width={39} height={21} fill={lime} /><Container x={105} y={25} width={39} height={21} fill={sage} />
        <path d="M23 67V41h18v26M28 41V28h9v13" fill={paper} stroke={ink} /><path d="M25 47h13M25 53h13M25 59h13" stroke={sage} />
        <path d="M14 68h169l-18 22H38L23 80Z" fill={ink} stroke={ink} /><path d="M28 76h140M46 83h101" stroke={sage} strokeWidth="1.2" />
        <path d="M29 32V15m0 2 15 5-15 4" fill={lime} stroke={ink} /><path d="M12 97q11-6 22 0t22 0t22 0t22 0t22 0t22 0t22 0t22 0" fill="none" stroke={sage} />
      </g>;
    case 'terminal':
      return <g>
        <path d="M46 88V23h11v65M127 88V23h10v65M40 23h119V13H40ZM57 23l70 58M127 23L57 81" fill={sage} stroke={ink} />
        <path d="M43 13 60 4h78l17 9M64 4l16 9M102 4l16 9" fill="none" stroke={ink} />
        <path d="M94 23v21M115 23v21M88 44h34v5H88Z" fill={ink} stroke={ink} />
        <Container x={79} y={49} width={53} height={25} fill={lime} />
        <Container x={143} y={66} width={42} height={24} /><Container x={11} y={66} width={29} height={24} />
        <path d="M40 90h22M122 90h20M14 97h171M48 84h7M129 84h7" stroke={ink} /><path d="M14 102h171" stroke={sage} />
      </g>;
    case 'customs':
      return <g>
        <path d="M35 15h66l12 13v65H35Z" fill={paper} stroke={ink} /><path d="M101 15v13h12" fill={sage} stroke={ink} />
        <path d="M47 30h33M47 38h51M47 44h51M47 50h30" stroke={sage} strokeWidth="2" />
        <rect x="46" y="60" width="37" height="22" rx="1" fill={sage} stroke={ink} /><path d="M51 65h27M51 70h27M51 75h18" stroke={paper} strokeWidth="1" />
        <path d="M103 62l25-12 25 12v24l-25 12-25-12Z" fill={sage} stroke={ink} /><path d="M103 62l25 12 25-12M128 74v24M116 56l25 12v10" fill="none" stroke={ink} />
        <circle cx="147" cy="40" r="17" fill={lime} stroke={ink} /><path d="m159 53 17 19" stroke={ink} strokeWidth="7" /><path d="m137 40 7 7 13-14" fill="none" stroke={ink} strokeWidth="3" />
        <path d="M20 99h162M27 91V57h8" fill="none" stroke={sage} />
      </g>;
    case 'stripping':
      return <g>
        <Container x={17} y={27} width={82} height={58} />
        <path d="M99 28l18 10v47H99" fill={ink} stroke={ink} /><path d="M104 34l10 6v39l-10-1Z" fill={sage} stroke={paper} strokeWidth="1" />
        <Forklift x={119} y={38} reverse />
        <path d="M102 64h23v20h-23Z" fill={lime} stroke={ink} /><path d="M113 64v20M102 73h23M99 86h29" stroke={ink} />
        <path d="M113 18h39m-7-5 7 5-7 5M13 96h177" fill="none" stroke={sage} />
      </g>;
    case 'stockholding':
      return <g>
        <path d="M24 40 100 10l76 30v53H24Z" fill={sage} stroke={ink} /><path d="M18 41 100 7l82 34" fill="none" stroke={ink} strokeWidth="3" />
        <path d="M67 43h65v50H67Z" fill={ink} stroke={ink} /><path d="M64 40h71v8H64Z" fill={paper} stroke={ink} />
        <path d="M72 51h55M72 55h55M72 59h55" stroke={sage} strokeWidth="1" />
        <VanBox x={76} y={67} width={44} height={25} />
        <rect x="34" y="52" width="23" height="15" fill={lime} stroke={ink} /><path d="M45 52v15M34 60h23" stroke={ink} strokeWidth="1" />
        <rect x="143" y="52" width="23" height="15" fill={lime} stroke={ink} /><path d="M154 52v15M143 60h23" stroke={ink} strokeWidth="1" />
        <path d="M38 78h15v15H38ZM146 78h15v15h-15" fill={paper} stroke={ink} /><path d="M19 95h162M81 29h38" stroke={ink} /><path d="M20 101h161" stroke={sage} />
      </g>;
    case 'haulage':
      return <g>
        <path d="M25 56h28l11 15v15H22V64Z" fill={sage} stroke={ink} /><path d="M29 60h20l8 11H28Z" fill={paper} stroke={ink} /><path d="M42 60v11M27 77h9" stroke={ink} />
        <path d="M64 76h109v8H64Z" fill={ink} stroke={ink} /><VanBox x={102} y={38} width={62} height={38} />
        <path d="M75 76V53l13-20 15 1-15 23v19Z" fill={lime} stroke={ink} /><path d="M88 33l18-14 11 4-17 16Z" fill={sage} stroke={ink} /><path d="M114 22l27 9-2 6-32-10Z" fill={ink} stroke={ink} />
        <path d="M80 64l15-25M139 35v9m-3 0q0 7 6 4" fill="none" stroke={ink} strokeWidth="2.3" /><circle cx="89" cy="35" r="3" fill={paper} stroke={ink} /><circle cx="110" cy="24" r="3" fill={paper} stroke={ink} />
        <Wheel x={40} y={85} r={9} /><Wheel x={143} y={85} r={9} /><path d="M22 73h-3v8h4M169 78h6v6h-6" fill={lime} stroke={ink} />
        <path d="M17 97h166M65 85v8h14" fill="none" stroke={sage} />
      </g>;
    case 'unloading':
      return <g>
        <path d="M17 66h24l11 13v9H16Z" fill={sage} stroke={ink} /><path d="M22 69h15l8 10H22Z" fill={paper} stroke={ink} />
        <path d="M52 79h45v8H52Z" fill={ink} stroke={ink} /><Wheel x={31} y={88} r={7} /><Wheel x={80} y={88} r={7} />
        <path d="M60 79V53l29-34 9 7-27 31v22Z" fill={lime} stroke={ink} /><path d="M91 20l44-5 2 8-39 5Z" fill={sage} stroke={ink} /><path d="M133 16l27 15-3 6-26-14Z" fill={ink} stroke={ink} />
        <path d="M158 34v13M153 47l-13 9M163 47l15 9" fill="none" stroke={ink} strokeWidth="1.5" /><VanBox x={124} y={55} width={60} height={36} />
        <path d="M61 82v14H49M91 84v12h12" fill="none" stroke={ink} strokeWidth="2.5" /><path d="M119 96h69M17 101h171" stroke={sage} />
        <circle cx="93" cy="23" r="3" fill={paper} stroke={ink} />
      </g>;
    case 'finance':
      return <g>
        <path d="M29 33 99 8l70 25v7H29Z" fill={sage} stroke={ink} /><path d="M47 30 99 13l52 17" fill="none" stroke={ink} />
        <path d="M26 88h146v8H26ZM33 81h132v7H33Z" fill={ink} stroke={ink} />
        {[42, 75, 108, 141].map(x => <g key={x}><path d={`M${x} 44h15v34h-15Z`} fill={paper} stroke={ink} /><path d={`M${x - 2} 40h19v6h-19ZM${x - 2} 77h19v5h-19Z`} fill={sage} stroke={ink} /><path d={`M${x + 5} 49v24M${x + 10} 49v24`} stroke={sage} strokeWidth="1" /></g>)}
        <circle cx="99" cy="28" r="8" fill={lime} stroke={ink} /><path d="M102 23c-8-2-8 5-2 5s5 7-3 5M99 21v14" fill="none" stroke={ink} strokeWidth="1.3" />
        <path d="M20 101h158" stroke={sage} />
      </g>;
    case 'payment':
      return <g>
        <path d="M37 14h60l12 12v67H37Z" fill={paper} stroke={ink} /><path d="M97 14v12h12" fill={sage} stroke={ink} />
        <path d="M49 32h37M49 40h47M49 46h47M49 52h29" stroke={sage} strokeWidth="2" />
        <rect x="24" y="61" width="68" height="36" rx="4" fill={ink} stroke={ink} /><path d="M25 70h66v7H25" fill={sage} stroke={sage} />
        <rect x="33" y="82" width="14" height="7" rx="1" fill={lime} /><path d="M55 85h26M55 90h16" stroke={paper} strokeWidth="1" />
        <path d="M129 55c-13 0-23 9-23 20v16h57V75c0-11-10-20-23-20" fill={sage} stroke={ink} />
        <circle cx="135" cy="41" r="13" fill={paper} stroke={ink} /><path d="M124 36c2-13 22-13 24 0-7 1-13-1-17-5l-7 5" fill={ink} stroke={ink} />
        <circle cx="164" cy="67" r="19" fill={lime} stroke={ink} /><path d="m154 67 7 7 14-15" fill="none" stroke={ink} strokeWidth="3" />
        <path d="M18 102h168" stroke={sage} />
      </g>;
    default:
      return <g><Container x={45} y={31} width={110} height={57} /><path d="M27 95h145" stroke={sage} /></g>;
  }
}

/** A compact, stage-specific logistics drawing. Size it through the parent or CSS. */
export default function StageIllustration({ stage }: { stage: string }) {
  return <svg className="stage-illustration" viewBox="0 0 200 110" fill="none" stroke={line} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" >
    <StageScene stage={stage} />
  </svg>;
}
