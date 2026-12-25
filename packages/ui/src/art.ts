/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck: ported artwork; the exported function below is typed.
// Sample frames, drawn in code. They stand in for what the image model would make.
// Ported from mockups/shared/art.js. Output is static markup built from fixed strings only.
import type { ArtStyle, SampleArt } from "./types";

type P = Record<string, string | number>;
const STYLES: Record<string, P> = {
  realistic: { sky1: '#0b1a33', sky2: '#3a6073', sea1: '#163f55', sea2: '#0d2a3c', land: '#1b2428', tower: '#e6e2d8', stripe: '#8e3b35', roof: '#242a33', light: '#ffe9a8', moon: '#dfe8ee', paper: '#e9e2cf', wood: '#4a3527', sand: '#8d7a5c', skin: '#b98a6a', cloth: '#35566b', line: 'none', w: 0 },
  cartoon:   { sky1: '#2b4fc2', sky2: '#7fc4f2', sea1: '#1f9fc4', sea2: '#146f9e', land: '#3f8f55', tower: '#ffffff', stripe: '#ef4a3c', roof: '#2d2f4a', light: '#ffe14d', moon: '#fff6c9', paper: '#fffaf0', wood: '#b5713d', sand: '#f2ca72', skin: '#f0b08a', cloth: '#ef6f3c', line: '#1a1a2e', w: .9 },
  watercolour: { sky1: '#8fb4cf', sky2: '#e8d9cf', sea1: '#79aeb4', sea2: '#4f8595', land: '#7f9a78', tower: '#fbf7ee', stripe: '#cf7f72', roof: '#5d6b80', light: '#fbe5a0', moon: '#fffbea', paper: '#fdf9ef', wood: '#b08e72', sand: '#dcc59e', skin: '#dfae93', cloth: '#7d93b8', line: 'none', w: 0 },
  comic:     { sky1: '#f0503f', sky2: '#ffd873', sea1: '#1c74b8', sea2: '#0f4a80', land: '#1e2d24', tower: '#fff4d6', stripe: '#e0332b', roof: '#111111', light: '#ffd21f', moon: '#fff4d6', paper: '#fff4d6', wood: '#8a4b22', sand: '#f4b63f', skin: '#f2a679', cloth: '#1f8f6a', line: '#0c0c0c', w: 1.6 },
  poster:    { sky1: '#1d2b3a', sky2: '#f08a3c', sea1: '#0f6f73', sea2: '#093f47', land: '#10161c', tower: '#f6d7a7', stripe: '#10161c', roof: '#10161c', light: '#ffcf6b', moon: '#ffe3b0', paper: '#f6d7a7', wood: '#3a2a22', sand: '#c9773f', skin: '#d98d5f', cloth: '#10161c', line: 'none', w: 0 },
};
let n = 0;
const stars = (c: string) => [[12,14],[31,9],[52,22],[70,7],[82,30],[20,38],[61,44],[8,56],[76,58],[44,6]]
  .map(([x, y]: number[], i: number) => `<circle cx="${x}" cy="${y}" r="${i%3 ? .5 : .9}" fill="${c}" opacity=".85"/>`).join('');
const waves = (p: P, y: number) => `<path d="M-5 ${y} q12 -4 24 0 t24 0 t24 0 t28 0 V165 H-5Z" fill="${p.sea1}"/>
  <path d="M-5 ${y+14} q12 4 24 0 t24 0 t24 0 t28 0 V165 H-5Z" fill="${p.sea2}"/>
  <path d="M10 ${y+8}h14M52 ${y+22}h18M22 ${y+38}h12M60 ${y+45}h16" stroke="${p.tower}" stroke-width=".8" opacity=".35" stroke-linecap="round"/>`;
const ink = (p: P) => `stroke="${p.line}" stroke-width="${p.w}" stroke-linejoin="round"`;
const tower = (p: P, x: number, y: number, s: number) => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M-9 60 L-6 8 H6 L9 60Z" fill="${p.tower}" ${ink(p)}/>
  <path d="M-7.4 34 H7.4 L8 45 H-8Z M-6.3 14 H6.3 L6.8 23 H-6.8Z" fill="${p.stripe}" ${ink(p)}/>
  <rect x="-7.5" y="5" width="15" height="3.5" fill="${p.roof}" ${ink(p)}/>
  <rect x="-4.5" y="-4" width="9" height="9" fill="${p.light}" ${ink(p)}/>
  <path d="M-6 -4 L0 -12 L6 -4Z" fill="${p.roof}" ${ink(p)}/></g>`;

const SCENES: Record<string, (p: P) => string> = {
  beam: (p: P) => `${stars(p.moon)}<circle cx="18" cy="26" r="8" fill="${p.moon}" ${ink(p)}/>
    <path d="M62 62 L-10 34 L-10 74Z" fill="${p.light}" opacity=".32"/>${waves(p,104)}
    <path d="M38 165 L44 122 L55 112 L68 114 L80 106 L95 110 V165Z" fill="${p.land}" ${ink(p)}/>${tower(p,64,62,.9)}`,
  letter: (p: P) => `<rect x="-5" y="-5" width="100" height="175" fill="${p.wood}"/>
    <rect x="14" y="14" width="62" height="74" rx="31" fill="${p.sky1}" ${ink(p)}/>
    <circle cx="56" cy="36" r="7" fill="${p.moon}"/><path d="M14 66 q16 -5 31 0 t31 0 V84 q0 4 -4 4 H18 q-4 0 -4 -4Z" fill="${p.sea1}"/>
    <path d="M45 14V88M14 52H76" stroke="${p.land}" stroke-width="2.4"/>
    <rect x="-5" y="112" width="100" height="58" fill="${p.land}"/>
    <path d="M16 120 L58 116 L62 146 L20 150Z" fill="${p.paper}" ${ink(p)}/>
    <path d="M23 126l29-3M24 132l31-3M25 138l22-2" stroke="${p.roof}" stroke-width="1"/>
    <path d="M68 104h9v10l4 6v28h-17v-28l4-6Z" fill="${p.sea1}" opacity=".85" ${ink(p)}/>
    <rect x="69" y="99" width="7" height="6" fill="${p.sand}" ${ink(p)}/>
    <path d="M8 116 V98" stroke="${p.paper}" stroke-width="4"/><path d="M8 95 q-5 -7 0 -14 q5 7 0 14Z" fill="${p.light}"/>`,
  shore: (p: P) => `${stars(p.moon)}<circle cx="68" cy="34" r="11" fill="${p.moon}" ${ink(p)}/>${waves(p,82)}
    <path d="M-5 124 q30 -10 55 2 t45 -2 V165 H-5Z" fill="${p.sand}" ${ink(p)}/>
    <g transform="translate(46 134) rotate(-18)"><path d="M-20 -9 H10 L17 -4 H24 V4 H17 L10 9 H-20 q-4 0 -4 -4 V-5 q0 -4 4 -4Z" fill="${p.sea1}" opacity=".8" ${ink(p)}/>
    <rect x="-14" y="-5" width="19" height="10" rx="2" fill="${p.paper}" ${ink(p)}/><rect x="24" y="-4.5" width="5" height="9" fill="${p.wood}" ${ink(p)}/></g>
    <path d="M2 128 q14 -5 28 0" stroke="${p.tower}" stroke-width="1.2" fill="none" opacity=".7"/>`,
  window: (p: P) => `<rect x="-5" y="-5" width="100" height="175" fill="${p.land}"/>
    <rect x="8" y="18" width="74" height="104" fill="${p.sky1}" ${ink(p)}/>
    <g>${stars(p.moon)}</g><path d="M8 92 q18 -4 37 0 t37 0 V122 H8Z" fill="${p.sea2}"/>
    <path d="M66 92 v-12" stroke="${p.tower}" stroke-width="2.4"/><circle cx="66" cy="78" r="7" fill="${p.light}" opacity=".35"/><circle cx="66" cy="78" r="2.4" fill="${p.light}"/>
    <path d="M45 18V122M8 62H82" stroke="${p.wood}" stroke-width="3"/>
    <rect x="2" y="122" width="86" height="7" fill="${p.wood}" ${ink(p)}/>
    <circle cx="28" cy="110" r="13" fill="${p.skin}" ${ink(p)}/><path d="M15 108 q1 -16 16 -15 q12 2 10 14 q-8 -8 -26 1Z" fill="${p.roof}"/>
    <path d="M6 165 q2 -40 22 -41 q22 1 24 41Z" fill="${p.cloth}" ${ink(p)}/>`,
  signal: (p: P) => `${stars(p.moon)}
    <path d="M45 56 L-10 20 L-10 50Z M45 56 L100 20 L100 50Z" fill="${p.light}" opacity=".55"/>
    <path d="M45 56 L-10 66 L-10 90Z M45 56 L100 66 L100 90Z" fill="${p.light}" opacity=".25"/>
    <circle cx="45" cy="55" r="13" fill="${p.light}" opacity=".3"/>${waves(p,108)}
    <path d="M16 165 L28 120 L45 112 L62 122 L76 165Z" fill="${p.land}" ${ink(p)}/>${tower(p,45,58,1)}`,
  octopus: (p: P) => `<rect x="-5" y="-5" width="100" height="175" fill="${p.sea2}"/><circle cx="16" cy="30" r="2" fill="${p.sea1}"/><circle cx="24" cy="18" r="3" fill="${p.sea1}"/><circle cx="74" cy="44" r="2.5" fill="${p.sea1}"/>
    <path d="M22 76 q0 -34 23 -34 t23 34 q0 14 -8 20 H30 q-8 -6 -8 -20Z" fill="${p.stripe}" ${ink(p)}/>
    ${[0,1,2,3,4].map(i => `<path d="M${28+i*8.5} 92 q${(i-2)*9} 22 ${(i-2)*5} 34 t${(i-2)*7} 20" fill="none" stroke="${p.stripe}" stroke-width="6" stroke-linecap="round"/>`).join('')}
    <circle cx="36" cy="72" r="5" fill="${p.paper}" ${ink(p)}/><circle cx="54" cy="72" r="5" fill="${p.paper}" ${ink(p)}/><circle cx="37" cy="73" r="2" fill="#111"/><circle cx="53" cy="73" r="2" fill="#111"/>`,
  door: (p: P) => `<rect x="-5" y="-5" width="100" height="175" fill="${p.roof}"/>
    <rect x="20" y="30" width="46" height="100" fill="${p.wood}" ${ink(p)}/><path d="M66 30 L74 34 V126 L66 130Z" fill="${p.light}"/>
    <path d="M66 130 L90 165 H58Z" fill="${p.light}" opacity=".3"/><rect x="27" y="40" width="32" height="34" fill="none" stroke="${p.land}" stroke-width="1.5"/>
    <rect x="27" y="84" width="32" height="36" fill="none" stroke="${p.land}" stroke-width="1.5"/><circle cx="59" cy="82" r="2.2" fill="${p.sand}"/>
    <rect x="34" y="12" width="18" height="11" fill="#111"/><text x="43" y="20.4" text-anchor="middle" font-family="monospace" font-size="7.5" fill="${p.stripe}">3:07</text>`,
  cat: (p: P) => `<rect x="-5" y="-5" width="100" height="175" fill="${p.sand}"/><rect x="-5" y="116" width="100" height="54" fill="${p.wood}"/>
    <path d="M24 120 q0 -42 21 -42 t21 42Z" fill="${p.roof}" ${ink(p)}/><path d="M28 66 L27 40 L40 50 H50 L63 40 L62 66 q-2 17 -17 17 T28 66Z" fill="${p.roof}" ${ink(p)}/>
    <circle cx="37" cy="62" r="3.6" fill="${p.light}"/><circle cx="53" cy="62" r="3.6" fill="${p.light}"/><path d="M37 59v6M53 59v6" stroke="#111" stroke-width="1.4"/>
    <path d="M43 71h4l-2 2.5Z" fill="${p.skin}"/><path d="M41 84 L45 88 L49 84 L48 90 L51 112 L45 119 L39 112 L42 90Z" fill="${p.stripe}" ${ink(p)}/>
    <path d="M14 126 L48 123 L52 146 L18 149Z" fill="${p.paper}" ${ink(p)}/><path d="M21 131l22-2M22 136l24-2M23 141l15-1" stroke="${p.roof}" stroke-width="1"/>`,
  clock: (p: P) => `<rect x="-5" y="-5" width="100" height="175" fill="${p.roof}"/><circle cx="45" cy="66" r="31" fill="${p.paper}" ${ink(p)}/>
    ${[...Array(12)].map((_, i) => `<path d="M45 39v5" stroke="${p.land}" stroke-width="1.6" transform="rotate(${i * 30} 45 66)"/>`).join('')}
    <path d="M45 66L61 66" stroke="${p.land}" stroke-width="3.4" stroke-linecap="round"/><path d="M45 66L68 80" stroke="${p.stripe}" stroke-width="1.8" stroke-linecap="round"/><circle cx="45" cy="66" r="2.4" fill="${p.land}"/>
    <rect x="-5" y="122" width="100" height="48" fill="${p.wood}"/><path d="M12 122v-9h16v9Z" fill="${p.sand}" ${ink(p)}/>`,
  doorstep: (p: P) => `<rect x="-5" y="-5" width="100" height="175" fill="${p.sky1}"/>${stars(p.moon)}<rect x="14" y="34" width="62" height="98" fill="${p.light}"/>
    <path d="M14 34L32 42V126L14 132Z" fill="${p.wood}" ${ink(p)}/><rect x="-5" y="130" width="100" height="40" fill="${p.land}"/><path d="M14 132H76L92 165H-2Z" fill="${p.light}" opacity=".28"/>
    <rect x="42" y="122" width="20" height="11" fill="${p.stripe}" ${ink(p)}/><circle cx="45" cy="22" r="4" fill="${p.light}"/>`,
  note: (p: P) => `<rect x="-5" y="-5" width="100" height="175" fill="${p.wood}"/><rect x="-5" y="-5" width="100" height="62" fill="${p.roof}"/><rect x="-5" y="55" width="100" height="5" fill="${p.light}"/>
    <path d="M-5 60H95L80 165H10Z" fill="${p.light}" opacity=".14"/><path d="M22 86L66 80L73 128L28 135Z" fill="${p.paper}" ${ink(p)}/>
    <text transform="rotate(-8 47 107)" x="47" y="104" text-anchor="middle" font-family="cursive" font-size="8.5" fill="${p.stripe}">Don't open</text><text transform="rotate(-8 47 107)" x="47" y="118" text-anchor="middle" font-family="cursive" font-size="8.5" fill="${p.stripe}">the door.</text>`,
  boss: (p: P) => `<rect x="-5" y="-5" width="100" height="175" fill="${p.sky2}"/><rect x="10" y="20" width="30" height="34" fill="${p.paper}" ${ink(p)}/><path d="M15 46l8-10 6 5 7-12" fill="none" stroke="${p.stripe}" stroke-width="2"/>
    <circle cx="66" cy="66" r="12" fill="${p.skin}" ${ink(p)}/><path d="M50 116q0-36 16-36t16 36Z" fill="${p.cloth}" ${ink(p)}/><circle cx="61" cy="65" r="3.4" fill="none" stroke="#222" stroke-width="1"/><circle cx="71" cy="65" r="3.4" fill="none" stroke="#222" stroke-width="1"/>
    <path d="M12 116q0-24 11-24t11 24Z" fill="${p.roof}" ${ink(p)}/><path d="M13 86V70l6 6h8l6-6v16q0 9-10 9t-10-9Z" fill="${p.roof}" ${ink(p)}/><circle cx="19" cy="84" r="1.8" fill="${p.light}"/><circle cx="28" cy="84" r="1.8" fill="${p.light}"/>
    <rect x="-5" y="114" width="100" height="10" fill="${p.wood}" ${ink(p)}/><rect x="2" y="124" width="86" height="46" fill="${p.wood}" opacity=".8"/><rect x="39" y="106" width="14" height="8" fill="${p.paper}" ${ink(p)}/>`,
  keyboard: (p: P) => `<rect x="-5" y="-5" width="100" height="175" fill="${p.sand}"/><rect x="14" y="24" width="62" height="46" rx="3" fill="${p.roof}" ${ink(p)}/>
    ${[34, 41, 48, 55].map((y) => `<text x="19" y="${y}" font-family="monospace" font-size="6" fill="${p.light}">jjjjjjjjjjjjj</text>`).join('')}<path d="M40 70h10v12H40Z" fill="${p.roof}"/>
    <rect x="-5" y="112" width="100" height="58" fill="${p.wood}"/><rect x="8" y="116" width="74" height="24" rx="3" fill="${p.paper}" ${ink(p)}/>
    <ellipse cx="46" cy="115" rx="30" ry="17" fill="${p.land}" ${ink(p)}/><circle cx="24" cy="112" r="13" fill="${p.land}" ${ink(p)}/><path d="M13 106l1-13 9 7Z M27 100l10-6-2 13Z" fill="${p.land}" ${ink(p)}/>
    <path d="M17 112q3 2 6 0M26 112q3 2 6 0" fill="none" stroke="${p.paper}" stroke-width="1.1"/><path d="M74 116q14 2 10 18" fill="none" stroke="${p.land}" stroke-width="6" stroke-linecap="round"/><text x="52" y="90" font-size="10" fill="${p.roof}">z z</text>`,
  hired: (p: P) => `<rect x="-5" y="-5" width="100" height="175" fill="${p.stripe}"/>
    ${[[12,22,20],[70,30,-35],[26,48,60],[78,70,15],[10,88,-20],[62,16,45],[84,108,70],[16,130,30]].map(([x, y, r], i) => `<rect x="${x}" y="${y}" width="6" height="3" fill="${i % 2 ? p.light : p.paper}" transform="rotate(${r} ${x} ${y})"/>`).join('')}
    <path d="M22 165q0-58 23-58t23 58Z" fill="${p.roof}" ${ink(p)}/><path d="M26 92L25 62l14 11h12l14-11-1 30q-2 19-19 19T26 92Z" fill="${p.roof}" ${ink(p)}/>
    <path d="M31 62l-1-18 8 8 7-12 7 12 8-8-1 18Z" fill="${p.light}" ${ink(p)}/><path d="M33 87q4-5 8 0M50 87q4-5 8 0" fill="none" stroke="${p.light}" stroke-width="2"/><path d="M43 96h5l-2.5 3Z" fill="${p.skin}"/>
    <path d="M41 112l4 4 4-4-1 7 3 26-6 7-6-7 3-26Z" fill="${p.stripe}" ${ink(p)}/>`,
  hearts: (p: P) => `<rect x="-5" y="-5" width="100" height="175" fill="${p.sea2}"/><path d="M14 90q0-52 31-52t31 52q0 20-12 28H26q-12-8-12-28Z" fill="${p.stripe}" ${ink(p)}/>
    ${[[30, 82, 1], [60, 82, 1], [45, 102, 1.35]].map(([x, y, s]) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 9C-14-1-7-12 0-5C7-12 14-1 0 9Z" fill="${p.paper}" ${ink(p)}/>`).join('')}
    ${[0,1,2,3,4].map((i) => `<path d="M${28 + i * 8.5} 116q${(i - 2) * 7} 16 ${(i - 2) * 9} 36" fill="none" stroke="${p.stripe}" stroke-width="6" stroke-linecap="round"/>`).join('')}`,
  swim: (p: P) => `<rect x="-5" y="-5" width="100" height="175" fill="${p.sea1}"/>${[30, 48, 112, 134].map((y, i) => `<path d="M${6 + i * 9} ${y}h${24 + i * 4}" stroke="${p.paper}" stroke-width="1.4" opacity=".5" stroke-linecap="round"/>`).join('')}
    <g transform="rotate(38 45 80)"><path d="M28 74q0-36 17-36t17 36q0 12-7 16H35q-7-4-7-16Z" fill="${p.stripe}" ${ink(p)}/>
    ${[0,1,2,3].map((i) => `<path d="M${36 + i * 6} 88q${(i - 1.5) * 3} 26 ${(i - 1.5) * 2} 54" fill="none" stroke="${p.stripe}" stroke-width="5" stroke-linecap="round"/>`).join('')}
    <circle cx="39" cy="72" r="3.6" fill="${p.paper}"/><circle cx="52" cy="72" r="3.6" fill="${p.paper}"/><circle cx="39" cy="71" r="1.6" fill="#111"/><circle cx="52" cy="71" r="1.6" fill="#111"/></g>`,
  crawl: (p: P) => `<rect x="-5" y="-5" width="100" height="175" fill="${p.sea2}"/><path d="M-5 126q28-12 50 0t50-4V170H-5Z" fill="${p.sand}" ${ink(p)}/>
    <path d="M2 128q4-22 16-16t10 18ZM64 126q8-30 22-18t10 14Z" fill="${p.land}" ${ink(p)}/>
    <path d="M28 100q0-32 18-32t18 32q0 10-6 14H34q-6-4-6-14Z" fill="${p.stripe}" ${ink(p)}/>
    ${[[34,-20],[41,-9],[50,9],[58,20]].map(([x, d]) => `<path d="M${x} 110q${d} 4 ${d} 18t${d * .6} 14" fill="none" stroke="${p.stripe}" stroke-width="5.5" stroke-linecap="round"/>`).join('')}
    <circle cx="39" cy="96" r="4" fill="${p.paper}" ${ink(p)}/><circle cx="53" cy="96" r="4" fill="${p.paper}" ${ink(p)}/><circle cx="40" cy="97" r="1.7" fill="#111"/><circle cx="52" cy="97" r="1.7" fill="#111"/>`,
};


export function sampleFrameSvg(scene: SampleArt, style: ArtStyle): string {
  const p = STYLES[style] || STYLES.realistic;
  const id = "f" + ++n;
  let defs = `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky1}"/><stop offset=".72" stop-color="${p.sky2}"/></linearGradient>`;
  const body = SCENES[scene](p);
  let over = "";
  let filter = "";
  if (style === "watercolour") {
    defs += `<filter id="${id}w" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".055" numOctaves="3" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="6"/></filter>`;
    filter = ` filter="url(#${id}w)"`;
  }
  if (style === "comic") {
    defs += `<pattern id="${id}d" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r="1" fill="#000"/></pattern>`;
    over = `<rect width="90" height="160" fill="url(#${id}d)" opacity=".13"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 160" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Sample picture: ${scene}, ${style}"><defs>${defs}</defs><rect width="90" height="160" fill="url(#${id}s)"/><g${filter}>${body}</g>${over}</svg>`;
}
