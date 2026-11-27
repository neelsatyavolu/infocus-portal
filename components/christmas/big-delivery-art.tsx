/**
 * The art for Santa's big delivery (big-delivery.tsx): the full team, eight reindeer in four pairs
 * behind Rudolph, pulling Santa's big sleigh with its lantern, bells and an overflowing sack.
 * Flying left to right. Classes starting `xm-bd-` animate in big-delivery.css.
 */

const SCARLET = "#D42B2B";
const GOLD = "#F2C14E";
const GOLD_DEEP = "#B8862B";
const SNOW = "#F7F3EA";
const LEATHER = "#6B3F1D";
const ANTLER = "#D9BC8C";
const HOOF = "#2A1A10";

/** Where each pair stands (x of the near reindeer); Rudolph leads alone. */
const PAIRS = [330, 450, 570, 690] as const;
const RUDOLPH_X = 815;
/** Where every rein starts: the front of the sleigh. */
const REIN_FROM = { x: 286, y: 112 } as const;

function Defs() {
  return (
    <defs>
      <linearGradient id="xm-bd-fur" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#B07A45" />
        <stop offset="1" stopColor="#6E4424" />
      </linearGradient>
      <linearGradient id="xm-bd-fur-far" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#8C5F36" />
        <stop offset="1" stopColor="#53321A" />
      </linearGradient>
      <linearGradient id="xm-bd-sleigh" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#E8394A" />
        <stop offset="0.55" stopColor="#B71C2C" />
        <stop offset="1" stopColor="#7E1020" />
      </linearGradient>
      <linearGradient id="xm-bd-coat" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#E23B3B" />
        <stop offset="1" stopColor="#A41A22" />
      </linearGradient>
      <linearGradient id="xm-bd-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFE08A" />
        <stop offset="1" stopColor={GOLD_DEEP} />
      </linearGradient>
      <linearGradient id="xm-bd-sack" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#A87543" />
        <stop offset="1" stopColor="#6A4422" />
      </linearGradient>
      <radialGradient id="xm-bd-lamp" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#FFF6C8" stopOpacity="0.95" />
        <stop offset="0.35" stopColor="#FFC94D" stopOpacity="0.55" />
        <stop offset="1" stopColor="#FF9A2E" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="xm-bd-nose" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#FFD0C8" />
        <stop offset="0.35" stopColor="#FF2B2B" />
        <stop offset="1" stopColor="#B30000" />
      </radialGradient>
      <linearGradient id="xm-bd-beam" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#FF4040" stopOpacity="0.55" />
        <stop offset="1" stopColor="#FF4040" stopOpacity="0" />
      </linearGradient>
    </defs>
  );
}

/** A small gold sleigh bell with a highlight and a slot. */
function Bell({ x, y, r = 4 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="url(#xm-bd-gold)" stroke={GOLD_DEEP} strokeWidth="0.6" />
      <path d={`M${x - r * 0.55} ${y + r * 0.25} h${r * 1.1}`} stroke="#5A3A10" strokeWidth="0.9" strokeLinecap="round" />
      <circle cx={x - r * 0.35} cy={y - r * 0.4} r={r * 0.28} fill="#FFFBE6" />
    </g>
  );
}

/** Two legs (upper and lower, with a hoof) that swing from the hip. */
function Leg({ hipX, hipY, phase, far }: { hipX: number; hipY: number; phase: "a" | "b"; far?: boolean }) {
  return (
    <g className={`xm-bd-leg xm-bd-leg-${phase}`} style={{ transformOrigin: `${hipX}px ${hipY}px` }}>
      <path
        d={`M${hipX} ${hipY} q2 14 -3 22 q-3 6 0 14`}
        fill="none"
        stroke={far ? "#53321A" : "#7A4A26"}
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <path d={`M${hipX - 5} ${hipY + 35} l6 1 l-1 5 l-6 -1 Z`} fill={HOOF} />
    </g>
  );
}

/** One reindeer, facing right, in local coordinates about 130 × 110. */
function Reindeer({ x, y, far, rudolph, delay }: { x: number; y: number; far?: boolean; rudolph?: boolean; delay: number }) {
  const fur = far ? "url(#xm-bd-fur-far)" : "url(#xm-bd-fur)";
  const scale = far ? 0.9 : 1;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g className="xm-bd-bob" style={{ animationDelay: `${delay}s` }}>
        {rudolph ? <path className="xm-bd-beam" d="M126 20 L300 -14 L300 66 Z" fill="url(#xm-bd-beam)" /> : null}
        {/* Far legs first, so the body covers their tops. */}
        <Leg hipX={24} hipY={56} phase="b" far />
        <Leg hipX={78} hipY={56} phase="a" far />
        {/* Tail */}
        <path d="M6 44 q-10 -6 -8 4 q4 6 10 2 Z" fill={SNOW} />
        {/* Body and belly */}
        <path d="M8 46 q2 -20 34 -22 q34 -2 50 6 q12 8 6 24 q-6 12 -40 14 q-34 2 -44 -8 q-8 -6 -6 -14 Z" fill={fur} />
        <path d="M20 64 q24 8 58 0 q-6 8 -28 9 q-22 0 -30 -9 Z" fill="#E4C9A2" opacity="0.85" />
        <ellipse cx="12" cy="50" rx="7" ry="9" fill={SNOW} opacity="0.85" />
        {/* Harness: a red girth with gold studs */}
        <path d="M52 27 q6 24 -2 47" fill="none" stroke={SCARLET} strokeWidth="6" />
        <circle cx="54" cy="36" r="1.6" fill={GOLD} />
        <circle cx="55" cy="48" r="1.6" fill={GOLD} />
        <circle cx="54" cy="60" r="1.6" fill={GOLD} />
        {/* Near legs */}
        <Leg hipX={30} hipY={58} phase="a" />
        <Leg hipX={84} hipY={58} phase="b" />
        {/* Neck and head */}
        <path d="M86 34 q6 -16 16 -24 l12 8 q-8 10 -12 24 Z" fill={fur} />
        <path d="M100 10 q10 -8 22 -2 q8 4 12 10 q2 5 -4 6 l-16 2 q-12 0 -14 -16 Z" fill={fur} />
        <path d="M126 14 q6 2 8 4 q0 4 -6 5" fill="#C99B6C" />
        <ellipse cx="104" cy="6" rx="6" ry="2.6" fill={far ? "#53321A" : "#7A4A26"} transform="rotate(-30 104 6)" />
        <circle cx="114" cy="9" r="2" fill="#1A0F08" />
        <circle cx="114.6" cy="8.3" r="0.6" fill="#FFFFFF" />
        <path d="M110 6 q3 -2 6 -1" stroke="#3A2414" strokeWidth="0.8" fill="none" />
        {/* Antlers */}
        <g stroke={ANTLER} strokeWidth="2.6" strokeLinecap="round" fill="none">
          <path d="M106 2 q-6 -12 -2 -24 M104 -10 l-8 -6 M105 -16 l7 -7 M104 -22 l-5 -6" />
          <path d="M112 1 q2 -14 10 -22 M117 -12 l8 -3 M120 -18 l2 -8" />
        </g>
        {/* Collar with bells */}
        <path d="M90 26 q8 8 18 2" fill="none" stroke={SCARLET} strokeWidth="6" strokeLinecap="round" />
        <Bell x={94} y={33} r={3.4} />
        <Bell x={101} y={34} r={3.4} />
        {/* Nose */}
        {rudolph ? (
          <g className="xm-bd-nose">
            <circle cx="135" cy="19" r="7" fill="#FF2B2B" opacity="0.35" />
            <circle cx="134" cy="19" r="4.6" fill="url(#xm-bd-nose)" />
            <circle cx="132.6" cy="17.6" r="1.3" fill="#FFFFFF" opacity="0.9" />
          </g>
        ) : (
          <ellipse cx="133" cy="18.5" rx="2.6" ry="2" fill="#2A1A10" />
        )}
      </g>
    </g>
  );
}

function Santa() {
  return (
    <g transform="translate(150 22)">
      {/* Body */}
      <path d="M2 78 q-4 -40 18 -50 q22 -8 40 2 q16 12 14 48 Z" fill="url(#xm-bd-coat)" />
      <path d="M38 30 v48" stroke={SNOW} strokeWidth="7" />
      <rect x="0" y="58" width="76" height="9" rx="2" fill="#1C1410" />
      <rect x="32" y="56" width="13" height="13" rx="2" fill="none" stroke="url(#xm-bd-gold)" strokeWidth="3" />
      {/* Waving arm and mitten */}
      <g className="xm-bd-wave" style={{ transformOrigin: "62px 40px" }}>
        <path d="M60 40 q18 -6 24 -28" fill="none" stroke="url(#xm-bd-coat)" strokeWidth="12" strokeLinecap="round" />
        <path d="M80 16 l8 4" stroke={SNOW} strokeWidth="7" strokeLinecap="round" />
        <ellipse cx="86" cy="6" rx="7" ry="8" fill="#1F7A45" />
        <ellipse cx="80" cy="4" rx="2.6" ry="4" fill="#1F7A45" transform="rotate(-25 80 4)" />
      </g>
      {/* Face, cheeks and happy eyes */}
      <circle cx="38" cy="16" r="15" fill="#F2C9A5" />
      <circle cx="28" cy="20" r="4" fill="#F08A8A" opacity="0.6" />
      <circle cx="49" cy="20" r="4" fill="#F08A8A" opacity="0.6" />
      <path d="M30 13 q3 -3 6 0 M41 13 q3 -3 6 0" stroke="#3A2414" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <circle cx="39" cy="19" r="3.2" fill="#E8A383" />
      {/* Beard and mustache */}
      <path
        d="M22 20 q-4 18 6 28 q6 8 10 10 q4 -2 10 -10 q10 -10 6 -28 q-4 8 -16 9 q-12 -1 -16 -9 Z"
        fill={SNOW}
      />
      <g fill="#FFFFFF" opacity="0.9">
        <circle cx="27" cy="36" r="3" />
        <circle cx="34" cy="44" r="3" />
        <circle cx="42" cy="44" r="3" />
        <circle cx="49" cy="36" r="3" />
      </g>
      <path d="M28 24 q5 -5 10 0 q5 -5 10 0 q-5 5 -10 1 q-5 4 -10 -1 Z" fill="#FFFFFF" />
      {/* Hat, fur band and floppy pompom */}
      <path d="M22 6 q4 -22 30 -18 q14 4 18 18 l-4 4 q-6 -10 -12 -8 Z" fill="url(#xm-bd-coat)" />
      <rect x="20" y="2" width="38" height="8" rx="4" fill={SNOW} />
      <g className="xm-bd-pom" style={{ transformOrigin: "62px 4px" }}>
        <circle cx="70" cy="10" r="6" fill={SNOW} />
      </g>
    </g>
  );
}

/** Presents, a candy cane and a teddy spilling out of the sack. */
function Sack() {
  return (
    <g transform="translate(30 0)">
      <rect x="20" y="22" width="26" height="24" rx="2" fill="#2F6FB0" />
      <path d="M33 22 v24 M20 34 h26" stroke={SNOW} strokeWidth="3" />
      <rect x="46" y="10" width="22" height="30" rx="2" fill={GOLD} transform="rotate(8 57 25)" />
      <path d="M57 10 v30" stroke={SCARLET} strokeWidth="3" transform="rotate(8 57 25)" />
      <rect x="66" y="26" width="24" height="20" rx="2" fill="#0A6B3C" />
      <path d="M78 26 v20" stroke={GOLD} strokeWidth="3" />
      <path d="M76 26 q-6 -8 2 -6 q8 -2 2 6" fill="none" stroke={GOLD} strokeWidth="2" />
      <path d="M8 34 q-4 -26 10 -24" fill="none" stroke={SNOW} strokeWidth="5" strokeLinecap="round" />
      <path d="M8 34 q-4 -26 10 -24" fill="none" stroke={SCARLET} strokeWidth="5" strokeLinecap="round" strokeDasharray="4 4" />
      <circle cx="96" cy="30" r="8" fill="#9A6B3C" />
      <circle cx="90" cy="23" r="3.5" fill="#9A6B3C" />
      <circle cx="102" cy="23" r="3.5" fill="#9A6B3C" />
      <circle cx="94" cy="29" r="1.2" fill="#1A0F08" />
      <circle cx="99" cy="29" r="1.2" fill="#1A0F08" />
      {/* The sack itself */}
      <path d="M0 108 q-8 -50 14 -70 q30 -14 70 -6 q30 10 24 70 q-50 14 -108 6 Z" fill="url(#xm-bd-sack)" />
      <path d="M14 40 q40 8 80 -4" fill="none" stroke="#4A2E14" strokeWidth="2.5" />
      <path d="M28 60 q6 20 2 40 M70 56 q8 22 4 44" fill="none" stroke="#5A3A1C" strokeWidth="1.2" opacity="0.7" />
    </g>
  );
}

function Sleigh() {
  return (
    <g>
      {/* Runners with struts and a curl at the front */}
      <g stroke="url(#xm-bd-gold)" strokeWidth="6" strokeLinecap="round" fill="none">
        <path d="M30 184 h236 q30 0 36 -22 q4 -16 -10 -16 q-10 2 -6 11" />
        <path d="M70 156 v26 M150 156 v26 M230 156 v26" strokeWidth="4.5" />
      </g>
      <Sack />
      <Santa />
      {/* The body: tall curled back, low middle, a scroll at the front */}
      <path
        d="M24 96 q-18 -34 6 -46 q22 -8 26 16 l8 42 h170 q22 0 30 -22 q10 -26 34 -22 q20 6 12 28 q-10 -12 -20 -4 q-6 4 -10 26 q-10 40 -60 44 h-176 q-28 0 -26 -40 Z"
        fill="url(#xm-bd-sleigh)"
        stroke="#5E0A16"
        strokeWidth="2"
      />
      {/* Gold trim and filigree */}
      <path d="M40 120 h208 q16 0 22 -12" fill="none" stroke="url(#xm-bd-gold)" strokeWidth="4" strokeLinecap="round" />
      <path d="M40 170 h196" fill="none" stroke="url(#xm-bd-gold)" strokeWidth="3" strokeLinecap="round" />
      <g fill="none" stroke="url(#xm-bd-gold)" strokeWidth="2.2" strokeLinecap="round">
        <path d="M70 146 q10 -16 22 -4 q8 10 -4 14 q-8 0 -6 -6" />
        <path d="M120 146 q10 -16 22 -4 q8 10 -4 14 q-8 0 -6 -6" />
        <path d="M170 146 q10 -16 22 -4 q8 10 -4 14 q-8 0 -6 -6" />
        <path d="M36 70 q-8 -12 4 -16 q10 0 6 10" />
        <path d="M292 72 q6 -10 14 -4" />
      </g>
      <path d="M40 98 q2 -20 10 -30" fill="none" stroke="#FF8A94" strokeWidth="2" opacity="0.5" strokeLinecap="round" />
      {/* Bells along the side */}
      {[60, 100, 140, 180, 220].map((x) => (
        <Bell key={x} x={x} y={130} r={4.5} />
      ))}
      {/* The lantern on the front curl */}
      <g transform="translate(300 52)">
        <circle className="xm-bd-glow" cx="0" cy="26" r="34" fill="url(#xm-bd-lamp)" />
        <path d="M0 0 v8" stroke={GOLD_DEEP} strokeWidth="2" />
        <path d="M-7 8 h14 l-2 6 h-10 Z" fill="url(#xm-bd-gold)" />
        <rect x="-6" y="14" width="12" height="18" rx="2" fill="#FFE9A0" stroke="url(#xm-bd-gold)" strokeWidth="2" />
        <path d="M0 18 q3 4 0 8 q-3 -4 0 -8 Z" fill="#FF9A2E" />
        <path d="M-8 32 h16 l-3 4 h-10 Z" fill="url(#xm-bd-gold)" />
      </g>
    </g>
  );
}

/** Leather reins from the sleigh to every collar, with a bell halfway along each. */
function Reins() {
  const collars = [...PAIRS.flatMap((x) => [x, x + 14]), RUDOLPH_X].map((x) => ({ x: x + 96, y: x % 2 ? 98 : 108 }));
  return (
    <g fill="none" stroke={LEATHER} strokeWidth="1.8" strokeLinecap="round">
      {collars.map(({ x, y }) => (
        <path key={x} d={`M${REIN_FROM.x} ${REIN_FROM.y} Q${(REIN_FROM.x + x) / 2} ${y + 18} ${x} ${y}`} />
      ))}
    </g>
  );
}

/** The whole team, about 1000 × 240. */
export function BigSleighArt() {
  return (
    <svg viewBox="-20 -60 1100 300" aria-hidden>
      <Defs />
      <Reins />
      {/* The far reindeer of each pair, a little higher and further back */}
      {PAIRS.map((x, index) => (
        <Reindeer key={`far-${x}`} x={x + 14} y={64} far delay={-0.15 - index * 0.11} />
      ))}
      <Sleigh />
      {PAIRS.map((x, index) => (
        <Reindeer key={x} x={x} y={76} delay={-index * 0.11} />
      ))}
      <Reindeer x={RUDOLPH_X} y={70} rudolph delay={-0.5} />
    </svg>
  );
}
