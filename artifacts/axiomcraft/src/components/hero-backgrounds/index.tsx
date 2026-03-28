/**
 * Hero Background Animations — five programmatically animated PC hardware scenes.
 * Each exports a full-viewport SVG/div scene in the "Brutalist luxury / futuristic noir" style.
 * Used in HeroSection.tsx (full size) and the Dashboard Home Editor gallery (thumbnail).
 */

import { motion } from "framer-motion";
import type { ComponentType } from "react";

/* ─── SHARED ACCENT COLOR ─────────────────────────────────────────────── */
const C  = "#00d4ff";   // primary cyan
const C2 = "#0099cc";   // secondary cyan

/* ══════════════════════════════════════════════════════════════════════════
   1. GPU FAN — two spinning GPU cooling fans with housing frame
   ══════════════════════════════════════════════════════════════════════════ */
const N_FAN_BLADES = 8;

function FanWheel({ cx, cy, r, rpm = 5, color = "#1e1e1e" }: {
  cx: number; cy: number; r: number; rpm?: number; color?: string;
}) {
  return (
    <motion.g
      style={{ transformBox: "fill-box", transformOrigin: "center" }}
      animate={{ rotate: 360 }}
      transition={{ duration: rpm, repeat: Infinity, ease: "linear" }}
    >
      <circle cx={cx} cy={cy} r={r * 0.97} fill={color} />
      {Array.from({ length: N_FAN_BLADES }).map((_, i) => {
        const a   = (i / N_FAN_BLADES) * Math.PI * 2;
        const bx  = cx + Math.sin(a) * r * 0.51;
        const by  = cy - Math.cos(a) * r * 0.51;
        const deg = (i / N_FAN_BLADES) * 360 - 18;
        return (
          <ellipse
            key={i}
            cx={bx} cy={by}
            rx={r * 0.155} ry={r * 0.41}
            fill="#1a1a1a" stroke="#2e2e2e" strokeWidth={0.6}
            transform={`rotate(${deg},${bx},${by})`}
          />
        );
      })}
      <circle cx={cx} cy={cy} r={r * 0.16}  fill="#111" stroke="#444" strokeWidth={2} />
      <circle cx={cx} cy={cy} r={r * 0.085} fill="#1c1c1c" stroke="#555" strokeWidth={1} />
      <circle cx={cx} cy={cy} r={r * 0.033} fill={C} opacity={0.95} />
    </motion.g>
  );
}

export function GpuFanBg() {
  return (
    <svg viewBox="0 0 800 450" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
      <defs>
        <radialGradient id="gfBg" cx="35%" cy="50%" r="70%">
          <stop offset="0%" stopColor="#181818" />
          <stop offset="100%" stopColor="#060606" />
        </radialGradient>
        <radialGradient id="gfDisk1" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#222" /><stop offset="80%" stopColor="#111" /><stop offset="100%" stopColor="#080808" />
        </radialGradient>
        <radialGradient id="gfDisk2" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#1e1e1e" /><stop offset="80%" stopColor="#101010" /><stop offset="100%" stopColor="#070707" />
        </radialGradient>
        <filter id="gfGlow"><feGaussianBlur stdDeviation="4" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>

      <rect width={800} height={450} fill="url(#gfBg)" />

      {/* Housing */}
      <rect x={28} y={55}  width={744} height={340} rx={8}  fill="none" stroke="#222" strokeWidth={1.5} />
      <rect x={42} y={70}  width={716} height={310} rx={6}  fill="none" stroke="#1a1a1a" strokeWidth={1} />
      {/* Back heatsink fins */}
      {Array.from({ length: 14 }).map((_, i) => (
        <rect key={i} x={42 + i * 52} y={70} width={1.5} height={310} fill="#111" opacity={0.6} />
      ))}

      {/* Fan 1 (large, left) */}
      <circle cx={248} cy={225} r={193} fill="url(#gfDisk1)" />
      <circle cx={248} cy={225} r={195} fill="none" stroke="#262626" strokeWidth={2} />
      <FanWheel cx={248} cy={225} r={178} rpm={5.2} color="#1c1c1c" />

      {/* Fan 2 (medium, right) */}
      <circle cx={572} cy={225} r={148} fill="url(#gfDisk2)" />
      <circle cx={572} cy={225} r={150} fill="none" stroke="#222" strokeWidth={2} />
      <FanWheel cx={572} cy={225} r={134} rpm={4.8} color="#1a1a1a" />

      {/* Cyan accent bar (diagonal, like the GPU in the screenshot) */}
      <motion.g filter="url(#gfGlow)" animate={{ opacity: [0.6, 1, 0.6] }} transition={{ duration: 3, repeat: Infinity }}>
        <line x1={95}  y1={162} x2={398} y2={290} stroke={C}  strokeWidth={3} />
        <line x1={98}  y1={158} x2={401} y2={286} stroke={C}  strokeWidth={1} opacity={0.4} />
      </motion.g>

      {/* Side I/O detail lines */}
      {[155, 195, 235, 275, 315].map(y => (
        <line key={y} x1={42} y1={y} x2={72} y2={y} stroke="#2a2a2a" strokeWidth={1} />
      ))}

      {/* Screw corners */}
      {[[48,75],[748,75],[48,370],[748,370]].map(([x,y],i) => (
        <circle key={i} cx={x} cy={y} r={5} fill="none" stroke="#333" strokeWidth={1.5} />
      ))}

      {/* Status LED */}
      <motion.circle cx={752} cy={82} r={4} fill={C}
        animate={{ opacity: [1, 0.25, 1] }}
        transition={{ duration: 1.4, repeat: Infinity }} />
    </svg>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   2. CPU DIE — dense LGA pin grid with glowing die and pulsing heat rings
   ══════════════════════════════════════════════════════════════════════════ */
export function CpuDieBg() {
  const PINS = 24;
  const PITCH = 12;
  const gridStart = { x: 800 / 2 - (PINS * PITCH) / 2, y: 450 / 2 - (PINS * PITCH) / 2 };

  return (
    <svg viewBox="0 0 800 450" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
      <defs>
        <radialGradient id="cpuBg" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#111" />
          <stop offset="100%" stopColor="#050505" />
        </radialGradient>
        <radialGradient id="cpuDieGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#1a2a30" />
          <stop offset="100%" stopColor="#0a0f10" />
        </radialGradient>
        <filter id="cpuGlow"><feGaussianBlur stdDeviation="6" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        <filter id="cpuRingGlow"><feGaussianBlur stdDeviation="10" /></filter>
      </defs>

      <rect width={800} height={450} fill="url(#cpuBg)" />

      {/* IHS (heat spreader) border */}
      <rect x={160} y={45} width={480} height={360} rx={6} fill="#0e0e0e" stroke="#2a2a2a" strokeWidth={2} />
      <rect x={168} y={53} width={464} height={344} rx={4} fill="#0a0a0a" stroke="#1e1e1e" strokeWidth={1} />

      {/* Pin grid */}
      {Array.from({ length: PINS }).map((_, row) =>
        Array.from({ length: PINS }).map((_, col) => {
          const x = gridStart.x + col * PITCH;
          const y = gridStart.y + row * PITCH;
          const distFromCenter = Math.hypot(x - 400, y - 225) / 200;
          const opacity = 0.3 + (1 - Math.min(distFromCenter, 1)) * 0.5;
          return (
            <circle key={`${row}-${col}`} cx={x} cy={y} r={2} fill="#2a3a3a" opacity={opacity} />
          );
        })
      )}

      {/* Die package (center) */}
      <rect x={290} y={140} width={220} height={170} rx={4} fill="url(#cpuDieGrad)" stroke="#00d4ff22" strokeWidth={1} />

      {/* Die sub-chips */}
      {[
        [300,150,90,70], [300,235,90,65], [400,150,100,70], [400,235,100,65],
      ].map(([x,y,w,h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} rx={2}
          fill="#0e1a1e" stroke="#1a2830" strokeWidth={0.8} />
      ))}

      {/* Pulsing heat rings */}
      {[40, 80, 120, 160].map((r, i) => (
        <motion.circle key={i} cx={400} cy={225} r={r} fill="none" stroke={C}
          strokeWidth={0.8}
          animate={{ opacity: [0, 0.4, 0], scale: [0.8, 1, 1.2] }}
          transition={{ duration: 2.5, repeat: Infinity, delay: i * 0.5, ease: "easeOut" }}
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
        />
      ))}

      {/* Center glow */}
      <motion.circle cx={400} cy={225} r={30} fill={C} opacity={0}
        animate={{ opacity: [0.05, 0.18, 0.05] }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        filter="url(#cpuGlow)" />

      {/* Capacitors on the edge */}
      {Array.from({ length: 8 }).map((_, i) => (
        <rect key={i} x={168} y={75 + i * 37} width={8} height={20} rx={2}
          fill="#1a1a1a" stroke="#333" strokeWidth={0.8} />
      ))}
      {Array.from({ length: 8 }).map((_, i) => (
        <rect key={i} x={624} y={75 + i * 37} width={8} height={20} rx={2}
          fill="#1a1a1a" stroke="#333" strokeWidth={0.8} />
      ))}

      {/* Status LED */}
      <motion.circle cx={172} cy={58} r={3.5} fill={C}
        animate={{ opacity: [1, 0.2, 1] }} transition={{ duration: 2, repeat: Infinity }} />
    </svg>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   3. CIRCUIT TRACES — PCB with animated light packets flowing along traces
   ══════════════════════════════════════════════════════════════════════════ */
const TRACES = [
  { x1: 0,   y1: 80,  x2: 800, y2: 80,  dur: 3.5 },
  { x1: 0,   y1: 160, x2: 800, y2: 160, dur: 2.8 },
  { x1: 0,   y1: 240, x2: 800, y2: 240, dur: 4.2 },
  { x1: 0,   y1: 320, x2: 800, y2: 320, dur: 3.1 },
  { x1: 0,   y1: 400, x2: 800, y2: 400, dur: 2.5 },
  { x1: 100, y1: 0,   x2: 100, y2: 450, dur: 3.8 },
  { x1: 250, y1: 0,   x2: 250, y2: 450, dur: 2.9 },
  { x1: 400, y1: 0,   x2: 400, y2: 450, dur: 4.0 },
  { x1: 550, y1: 0,   x2: 550, y2: 450, dur: 3.3 },
  { x1: 700, y1: 0,   x2: 700, y2: 450, dur: 2.7 },
];

function TracePacket({ x1, y1, x2, y2, dur, delay = 0 }: {
  x1: number; y1: number; x2: number; y2: number; dur: number; delay?: number;
}) {
  const isHoriz = y1 === y2;
  const len = isHoriz ? x2 - x1 : y2 - y1;
  return (
    <motion.line
      x1={x1} y1={y1} x2={isHoriz ? x1 + 40 : x2} y2={isHoriz ? y1 : y1 + 40}
      stroke={C} strokeWidth={1.5}
      initial={isHoriz ? { x: -40 } : { y: -40 }}
      animate={isHoriz ? { x: [-(40), len + 40] } : { y: [-(40), len + 40] }}
      transition={{ duration: dur, repeat: Infinity, ease: "linear", delay }}
      opacity={0.85}
    />
  );
}

export function CircuitTracesBg() {
  return (
    <svg viewBox="0 0 800 450" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
      <defs>
        <radialGradient id="ctBg" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor="#070e0f" />
          <stop offset="100%" stopColor="#030708" />
        </radialGradient>
        <filter id="ctGlow"><feGaussianBlur stdDeviation="2.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        <clipPath id="ctClip"><rect width={800} height={450} /></clipPath>
      </defs>

      <rect width={800} height={450} fill="url(#ctBg)" />

      {/* Static traces */}
      {TRACES.map((t, i) => (
        <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2}
          stroke="#0a2a2a" strokeWidth={1} />
      ))}

      {/* Nodes at intersections */}
      {[80, 160, 240, 320, 400].map(y =>
        [100, 250, 400, 550, 700].map(x => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={3}
            fill="#0d1e1e" stroke="#143535" strokeWidth={1} />
        ))
      )}

      {/* Flowing packets — clipped to viewport */}
      <g clipPath="url(#ctClip)" filter="url(#ctGlow)">
        {TRACES.map((t, i) => (
          <TracePacket key={i} {...t} delay={i * 0.35} />
        ))}
        {/* Second pass with offset delays for density */}
        {TRACES.slice(0, 5).map((t, i) => (
          <TracePacket key={`b${i}`} {...t} delay={i * 0.35 + t.dur / 2} />
        ))}
      </g>

      {/* PCB chip outlines */}
      {[[340, 185, 120, 80], [130, 100, 80, 60], [580, 270, 100, 70]].map(([x, y, w, h], i) => (
        <g key={i}>
          <rect x={x} y={y} width={w} height={h} rx={3}
            fill="#050d0d" stroke="#0d2525" strokeWidth={1.5} />
          {Array.from({ length: 4 }).map((_, j) => (
            <rect key={j} x={x + j * (w / 4)} y={y - 5} width={2} height={5}
              fill="#0d2525" />
          ))}
          {Array.from({ length: 4 }).map((_, j) => (
            <rect key={j} x={x + j * (w / 4)} y={y + h} width={2} height={5}
              fill="#0d2525" />
          ))}
        </g>
      ))}

      {/* Status LED */}
      <motion.circle cx={750} cy={420} r={3.5} fill={C}
        animate={{ opacity: [1, 0.15, 1] }} transition={{ duration: 1.6, repeat: Infinity }} />
    </svg>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   4. RAM ARRAY — vertical memory modules with scan line and glow
   ══════════════════════════════════════════════════════════════════════════ */
const RAM_MODULES = [
  { x: 65,  label: "A1" },
  { x: 175, label: "A2" },
  { x: 315, label: "B1" },
  { x: 425, label: "B2" },
  { x: 535, label: "C1" },
  { x: 645, label: "C2" },
];

export function RamArrayBg() {
  return (
    <svg viewBox="0 0 800 450" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
      <defs>
        <radialGradient id="ramBg" cx="50%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#0e0e10" />
          <stop offset="100%" stopColor="#050507" />
        </radialGradient>
        <linearGradient id="ramModule" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%"   stopColor="#151516" />
          <stop offset="50%"  stopColor="#1e1e20" />
          <stop offset="100%" stopColor="#141416" />
        </linearGradient>
        <filter id="ramGlow"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>

      <rect width={800} height={450} fill="url(#ramBg)" />

      {/* Motherboard slot base */}
      <rect x={50} y={380} width={700} height={30} rx={2} fill="#111" stroke="#222" strokeWidth={1} />
      {RAM_MODULES.map(({ x }) => (
        <rect key={x} x={x + 45} y={380} width={8} height={30} fill="#0a0a0c" />
      ))}

      {/* RAM sticks */}
      {RAM_MODULES.map(({ x, label }, mi) => (
        <g key={x}>
          {/* PCB body */}
          <rect x={x} y={50} width={100} height={330} rx={2}
            fill="url(#ramModule)" stroke="#252525" strokeWidth={1} />

          {/* Gold contacts at bottom */}
          {Array.from({ length: 20 }).map((_, i) => (
            <rect key={i} x={x + 3 + i * 4.7} y={355} width={3} height={25}
              fill="#2a2200" stroke="#3a3000" strokeWidth={0.3} />
          ))}

          {/* IC chips on stick */}
          {Array.from({ length: 4 }).map((_, i) => (
            <rect key={i} x={x + 15} y={70 + i * 65} width={70} height={48} rx={2}
              fill="#0f0f10" stroke="#1e1e20" strokeWidth={0.8} />
          ))}

          {/* RGB / LED strip at top */}
          <motion.rect x={x + 4} y={52} width={92} height={8} rx={1}
            fill={C}
            animate={{ opacity: [0.15, 0.55, 0.15] }}
            transition={{ duration: 2 + mi * 0.3, repeat: Infinity, ease: "easeInOut", delay: mi * 0.2 }}
            filter="url(#ramGlow)"
          />

          {/* Label */}
          <text x={x + 50} y={42} textAnchor="middle"
            fill="#2a3a3a" fontSize={9} fontFamily="monospace" letterSpacing={2}>
            {label}
          </text>
        </g>
      ))}

      {/* Horizontal scan line sweeping down */}
      <motion.rect x={50} y={50} width={700} height={3} rx={1}
        fill={C} opacity={0.4}
        filter="url(#ramGlow)"
        animate={{ y: [50, 378, 50] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Status LED */}
      <motion.circle cx={752} cy={420} r={4} fill={C}
        animate={{ opacity: [1, 0.2, 1] }} transition={{ duration: 1.8, repeat: Infinity }} />
    </svg>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   5. HEATSINK — parallel cooling fins with thermal glow sweep
   ══════════════════════════════════════════════════════════════════════════ */
export function HeatsinkBg() {
  const FINS = 26;
  const FIN_W = 14;
  const FIN_GAP = 16;
  const startX = (800 - FINS * (FIN_W + FIN_GAP)) / 2;

  return (
    <svg viewBox="0 0 800 450" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
      <defs>
        <radialGradient id="hsBg" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor="#0d0d0e" />
          <stop offset="100%" stopColor="#050505" />
        </radialGradient>
        <linearGradient id="finGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor="#1e1e20" />
          <stop offset="60%"  stopColor="#141415" />
          <stop offset="100%" stopColor="#0a0a0b" />
        </linearGradient>
        <filter id="hsGlow"><feGaussianBlur stdDeviation="8" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        <filter id="hsLineGlow"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>

      <rect width={800} height={450} fill="url(#hsBg)" />

      {/* Heat pipe base */}
      <rect x={0} y={370} width={800} height={50} fill="#0e0e10" stroke="#1a1a1c" strokeWidth={1} />
      {[100, 250, 400, 550, 700].map(x => (
        <ellipse key={x} cx={x} cy={395} rx={18} ry={12} fill="#131315" stroke="#222" strokeWidth={1.5} />
      ))}

      {/* Fins */}
      {Array.from({ length: FINS }).map((_, i) => {
        const x = startX + i * (FIN_W + FIN_GAP);
        const distFromCenter = Math.abs(i - FINS / 2) / (FINS / 2);
        const h = 280 + distFromCenter * -60;
        const topY = 90 + distFromCenter * 30;
        return (
          <rect key={i} x={x} y={topY} width={FIN_W} height={h} rx={1}
            fill="url(#finGrad)" stroke="#1a1a1c" strokeWidth={0.5}
            opacity={0.9 - distFromCenter * 0.3}
          />
        );
      })}

      {/* Cross-bars connecting fins */}
      {[120, 200, 280, 360].map(y => (
        <rect key={y} x={startX} y={y} width={FINS * (FIN_W + FIN_GAP) - FIN_GAP} height={3}
          fill="#111" opacity={0.8} />
      ))}

      {/* Thermal glow sweep (horizontal) */}
      <motion.rect
        x={-80} y={40} width={80} height={370}
        fill={C} opacity={0}
        filter="url(#hsGlow)"
        animate={{ x: [-80, 880], opacity: [0, 0.12, 0] }}
        transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut", repeatDelay: 1 }}
      />

      {/* Cyan highlight line on center fin */}
      <motion.rect
        x={startX + (FINS / 2) * (FIN_W + FIN_GAP) - 1} y={90} width={2} height={280}
        fill={C}
        animate={{ opacity: [0.3, 0.9, 0.3] }}
        transition={{ duration: 2, repeat: Infinity }}
        filter="url(#hsLineGlow)"
      />

      {/* Status LED */}
      <motion.circle cx={752} cy={430} r={4} fill={C}
        animate={{ opacity: [1, 0.2, 1] }} transition={{ duration: 1.7, repeat: Infinity }} />
    </svg>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   6. ORIGINAL PHOTO — the classic hero-bg.png
   ══════════════════════════════════════════════════════════════════════════ */
export function OriginalPhotoBg() {
  return (
    <img
      src={`${import.meta.env.BASE_URL}images/hero-bg.png`}
      alt="Hero background"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
    />
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   REGISTRY — maps ID → { label, component }
   ══════════════════════════════════════════════════════════════════════════ */
export type HeroBgId = "original-photo" | "gpu-fan" | "cpu-die" | "circuit-traces" | "ram-array" | "heatsink";

export const HERO_BACKGROUNDS: Record<HeroBgId, { label: string; component: ComponentType }> = {
  "original-photo": { label: "Original",      component: OriginalPhotoBg },
  "gpu-fan":        { label: "GPU Fan",        component: GpuFanBg },
  "cpu-die":        { label: "CPU Die",        component: CpuDieBg },
  "circuit-traces": { label: "Circuit Traces", component: CircuitTracesBg },
  "ram-array":      { label: "RAM Array",      component: RamArrayBg },
  "heatsink":       { label: "Heatsink",       component: HeatsinkBg },
};

export const HERO_BG_IDS = Object.keys(HERO_BACKGROUNDS) as HeroBgId[];
