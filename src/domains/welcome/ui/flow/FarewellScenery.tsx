import type { TrainerLevel } from '../../../../shared/model/assessments.ts'

const W = 1200
const H = 260

// Each level's own landscape, always further and higher: the village, the sea, the mountains
// and the summit under the stars. Colors come from the level's palette (flow-farewell.css).
const Village = () => (
  <>
    <circle className="fw-sun" cx="930" cy="96" r="52" />
    <path className="fw-far" d="M0 170Q200 80 420 150T840 130T1200 160V260H0Z" />
    <path className="fw-mid" d="M0 205Q260 130 560 190T1200 180V260H0Z" />
    {[220, 300, 372].map((x, i) => (
      <g key={x} transform={`translate(${x} ${168 - i * 5})`}>
        <rect width="44" height="34" fill="#fff4dc" />
        <path d="M-7 2 22-22 51 2Z" fill="#c8553d" />
        <rect x="17" y="14" width="11" height="20" fill="#7a4a2c" />
      </g>
    ))}
    <path className="fw-near" d="M0 232Q300 190 640 228T1200 214V260H0Z" />
  </>
)

const Sea = () => (
  <>
    <circle className="fw-sun" cx="250" cy="120" r="46" />
    <path className="fw-far" d="M760 178q70-86 150-60 70-48 150 6 70-10 140 54Z" />
    <path className="fw-mid" d="M0 172H1200V260H0Z" />
    <g className="fw-sail">
      <g className="fw-boat">
        <path d="M520 178h120l-22 32h-78Z" fill="#7a4a2c" />
        <path d="M578 70v104h-52q10-66 52-104Z" fill="#fff4dc" />
        <path d="M586 88v86h46q-6-52-46-86Z" fill="#ffc425" />
      </g>
    </g>
    <path
      className="fw-near fw-wave"
      d="M-120 222q30-16 60 0t60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0V270H-120Z"
    />
  </>
)

const Mountains = () => (
  <>
    <circle className="fw-sun" cx="980" cy="70" r="38" />
    {/* Longer than the view: it moves to the left on a wide screen. */}
    <g className="fw-range">
      <path
        className="fw-far"
        d="M0 220 180 90l110 80L470 40l190 160 130-90 170 110 110-70 130 80 120-60 150 70 90-50v130H0Z"
      />
      <path d="m470 40-50 44 34-8 18 18 22-18 28 10Z" fill="#fff" />
    </g>
    <path className="fw-mid" d="M0 240 210 150l170 70 210-90 220 100 180-60 210 60v30H0Z" />
    <g className="fw-cable">
      <path d="M60 60 1150 150" stroke="#ffffffb3" strokeWidth="3" />
      <g className="fw-cabin">
        <path d="M0 0v18" stroke="#fff" strokeWidth="4" />
        <rect x="-28" y="18" width="56" height="38" rx="9" fill="#ffc425" />
        <rect x="-20" y="25" width="17" height="15" rx="3" fill="#2b2a5c" />
        <rect x="3" y="25" width="17" height="15" rx="3" fill="#2b2a5c" />
      </g>
    </g>
    <path className="fw-near" d="M0 250Q320 214 660 246T1200 236V260H0Z" />
  </>
)

const Summit = () => (
  <>
    {Array.from({ length: 26 }, (_, i) => (
      <circle
        key={i}
        className="fw-star"
        cx={(i * 197) % W}
        cy={8 + ((i * 53) % 130)}
        r={1.6 + (i % 3)}
        style={{ animationDelay: `-${(i % 7) * 0.5}s` }}
      />
    ))}
    <path
      className="fw-far"
      d="M0 230 160 150l150 60 150-90 140 60 170-80 180 100 120-50 130 70v40H0Z"
    />
    <g className="fw-summit">
      <path className="fw-mid" d="M330 260 600 62l270 198Z" />
      <path d="m600 62-60 44 38-6 22 20 24-20 34 6Z" fill="#fff" />
      <path d="M600 64V6" stroke="#fff4dc" strokeWidth="5" strokeLinecap="round" />
      <path className="fw-flag" d="M602 8q24-10 46 2t44 0v30q-22 10-44 0t-46 0Z" fill="#ffc425" />
    </g>
    <path className="fw-near" d="M0 252Q320 224 660 248T1200 240V260H0Z" />
  </>
)

const SCENES: Record<TrainerLevel, () => React.ReactNode> = {
  A1: Village,
  A2: Sea,
  B1: Mountains,
  B2: Summit,
}

export const FarewellScenery = ({ level }: { level: TrainerLevel }) => {
  const Scene = SCENES[level]
  return (
    <svg
      className="fw-land"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden
    >
      <Scene />
    </svg>
  )
}
