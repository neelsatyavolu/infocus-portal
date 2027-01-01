import type { ReactNode } from "react";

/** The palette of the campus art in the hero. Artwork, so it stays the same in both themes. */
const C = {
  night: "#1a1d1a",
  ink: "#0f110f",
  deep: "#132e24",
  forest: "#14482f",
  green: "#0b6e3e",
  sage: "#5b9a78",
  light: "#a6cfb5",
  pale: "#c9dfd0",
  white: "#ecefea"
} as const;

function Scene({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden className="block aspect-video w-full">
      <rect width="320" height="180" fill={C.night} />
      {children}
    </svg>
  );
}

function Tree({ x, y, size, fill }: { x: number; y: number; size: number; fill: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${size})`}
      d="M0-60 9-40H4L14-22H7L19 0H-19L-7-22H-14L-4-40H-9Z"
      fill={fill}
    />
  );
}

export function BikeScene() {
  return (
    <Scene>
      <circle cx="160" cy="92" r="80" fill={C.light} />
      <circle cx="160" cy="92" r="60" fill={C.pale} />
      <circle cx="160" cy="92" r="40" fill={C.white} />
      <path d="M0 112 70 78 150 116 236 74 320 108V180H0Z" fill={C.sage} />
      <path d="M0 128 90 108 190 130 320 104V180H0Z" fill={C.green} />
      <Tree x={34} y={142} size={1.2} fill={C.forest} />
      <Tree x={62} y={144} size={0.85} fill={C.deep} />
      <Tree x={286} y={142} size={1.3} fill={C.forest} />
      <Tree x={258} y={144} size={0.8} fill={C.deep} />
      <path d="M0 142H320V180H0Z" fill={C.ink} />
      <path d="M8 166H52M78 166H122M148 166H192M218 166H262M288 166H320" stroke={C.light} strokeWidth="3" />
      <g transform="translate(0 -11)" fill="none" stroke={C.ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="122" cy="126" r="25" />
        <circle cx="200" cy="126" r="25" />
        <path d="M122 126 142 88H186L158 126ZM158 126 138 78M200 126 182 72H196M128 77H148" />
      </g>
      <circle cx="158" cy="115" r="6" fill={C.green} stroke={C.ink} strokeWidth="3" />
    </Scene>
  );
}

export function RobotScene() {
  return (
    <Scene>
      <path d="M0 0H320V134H0Z" fill={C.deep} />
      <path d="M22 20H132V86H22Z" fill={C.forest} />
      <g stroke={C.sage} strokeWidth="5" strokeLinecap="round">
        <path d="M42 36V70M35 36H49M66 34V72M90 34V58M110 36V66" />
        <circle cx="90" cy="65" r="7" fill="none" />
      </g>
      <circle cx="226" cy="72" r="64" fill={C.green} />
      <circle cx="226" cy="72" r="46" fill={C.sage} />
      <path d="M0 134H320V180H0Z" fill={C.ink} />
      <path d="M0 134H320" stroke={C.forest} strokeWidth="4" />
      <path d="M150 112V56L214 34" fill="none" stroke={C.white} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="150" cy="56" r="10" fill={C.green} stroke={C.white} strokeWidth="4" />
      <path d="M212 35 238 22M212 35 236 52" stroke={C.light} strokeWidth="7" strokeLinecap="round" />
      <circle cx="248" cy="38" r="14" fill={C.white} />
      <path d="M237 31C245 37 245 43 240 49M259 30C251 36 251 42 256 48" fill="none" stroke={C.sage} strokeWidth="2.5" />
      <rect x="102" y="102" width="116" height="36" rx="6" fill={C.light} />
      <rect x="102" y="124" width="116" height="14" fill={C.green} />
      <rect x="116" y="109" width="26" height="9" rx="2" fill={C.ink} />
      <circle cx="194" cy="113" r="4" fill={C.ink} />
      <circle cx="206" cy="113" r="4" fill={C.ink} />
      <g fill={C.night} stroke={C.white} strokeWidth="5">
        <circle cx="122" cy="142" r="14" />
        <circle cx="160" cy="142" r="14" />
        <circle cx="198" cy="142" r="14" />
      </g>
    </Scene>
  );
}

export function LunchScene() {
  return (
    <Scene>
      <circle cx="160" cy="70" r="62" fill={C.light} />
      <circle cx="160" cy="70" r="50" fill={C.white} />
      <path d="M160 26V34M160 106V114M116 70H124M196 70H204" stroke={C.forest} strokeWidth="5" strokeLinecap="round" />
      <path d="M160 70V40M160 70 176 52" stroke={C.ink} strokeWidth="6" strokeLinecap="round" />
      <circle cx="160" cy="70" r="5" fill={C.green} />
      <path d="M0 122C50 96 92 104 128 120S250 104 320 116V180H0Z" fill={C.green} />
      <path d="M0 146H320V180H0Z" fill={C.deep} />
      <g fill={C.forest}>
        <circle cx="34" cy="66" r="30" />
        <circle cx="62" cy="84" r="22" />
        <circle cx="10" cy="88" r="26" />
        <circle cx="290" cy="62" r="32" />
        <circle cx="262" cy="84" r="20" />
        <circle cx="314" cy="86" r="26" />
      </g>
      <path d="M34 92V150M292 90V150" stroke={C.ink} strokeWidth="9" />
      <path d="M104 126 84 172M216 126 236 172M94 150H226" stroke={C.ink} strokeWidth="8" strokeLinecap="round" />
      <rect x="78" y="118" width="164" height="11" rx="3" fill={C.light} />
      <rect x="54" y="146" width="212" height="9" rx="3" fill={C.sage} />
      <path d="M112 96H140V118H112Z" fill={C.white} />
      <path d="M112 96 117 90H145L140 96ZM140 96 145 90V112L140 118Z" fill={C.pale} />
      <circle cx="170" cy="109" r="9" fill={C.green} />
      <path d="M170 101C170 96 173 94 177 94" fill="none" stroke={C.ink} strokeWidth="3" strokeLinecap="round" />
      <path d="M196 98H212L209 118H199Z" fill={C.forest} />
      <path d="M204 98 208 86" stroke={C.ink} strokeWidth="3" strokeLinecap="round" />
    </Scene>
  );
}

export function TheatreScene() {
  return (
    <Scene>
      <rect width="320" height="132" fill={C.deep} />
      <path d="M138 0H182L244 132H76Z" fill={C.sage} />
      <path d="M148 0H172L214 132H106Z" fill={C.light} />
      <rect y="126" width="320" height="54" fill={C.forest} />
      <ellipse cx="160" cy="134" rx="78" ry="10" fill={C.white} />
      <path d="M160 62V132M144 134H176" stroke={C.ink} strokeWidth="5" strokeLinecap="round" />
      <rect x="152" y="42" width="16" height="28" rx="8" fill={C.ink} />
      <path d="M152 54H168" stroke={C.sage} strokeWidth="3" />
      <path d="M0 0H86C84 50 66 92 34 130H0Z" fill={C.green} />
      <path d="M320 0H234C236 50 254 92 286 130H320Z" fill={C.green} />
      <path d="M22 0C22 54 16 94 6 130M44 0C43 52 34 94 20 130M66 0C64 50 50 92 30 126" fill="none" stroke={C.forest} strokeWidth="5" />
      <path d="M298 0C298 54 304 94 314 130M276 0C277 52 286 94 300 130M254 0C256 50 270 92 290 126" fill="none" stroke={C.forest} strokeWidth="5" />
      <path d="M0 0H320V12C300 26 280 26 267 12 254 26 227 26 213 12 200 26 173 26 160 12 147 26 120 26 107 12 93 26 66 26 53 12 40 26 20 26 0 12Z" fill={C.forest} />
      <g fill={C.ink}>
        {[18, 60, 102, 144, 186, 228, 270, 312].map((x) => (
          <g key={x}>
            <circle cx={x} cy="157" r="11" />
            <path d={`M${x - 20} 180C${x - 20} 166 ${x + 20} 166 ${x + 20} 180Z`} />
          </g>
        ))}
      </g>
    </Scene>
  );
}
