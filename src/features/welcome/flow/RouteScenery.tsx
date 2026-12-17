// The landscape behind a route step. Decoration only: it reads no data, and the
// sky and sun follow the stage through CSS (styles/flow-route.css).
const TREES = [
  [3, 9, 1],
  [12, 17, 0.7],
  [27, 3, 1.15],
  [44, 14, 0.65],
  [61, 2, 1],
  [74, 16, 0.75],
  [87, 7, 0.95],
  [96, 15, 0.8],
]

const Bird = () => (
  <svg viewBox="0 0 32 12" className="scene-wing">
    <path d="M1 9q8-10 15 0 7-10 15 0" />
  </svg>
)

export const RouteScenery = () => (
  <div className="route-scenery" aria-hidden>
    <span className="scene-sun" />
    <span className="scene-cloud" />
    <span className="scene-cloud is-far" />
    <span className="scene-birds">
      <Bird />
      <Bird />
    </span>
    <svg className="scene-land" viewBox="0 0 1200 420" preserveAspectRatio="none">
      <path
        className="scene-mountains"
        d="M0 210 160 80l90 75L400 20l165 150 135-90 170 115L1010 40l190 150v230H0Z"
      />
      <path
        className="scene-snow"
        d="m400 20-44 40 31-7 15 14 18-16 25 8zM1010 40l-37 37 27-7 13 13 16-14 20 8z"
      />
      <path className="scene-hill-far" d="M0 230q200-90 430-30t420-20 350 10v230H0Z" />
      <path className="scene-hill" d="M0 300q260-80 560 0t640-30v150H0Z" />
      <path className="scene-ground" d="M0 390q300-40 640 12t560-28v46H0Z" />
    </svg>
    {TREES.map(([left, bottom, scale], i) => (
      <svg
        key={left}
        viewBox="0 0 64 96"
        className={`scene-tree ${i % 2 ? 'is-dark' : ''}`}
        style={{
          left: `${left}%`,
          bottom: `${bottom}%`,
          scale: String(scale),
          animationDelay: `${-i * 0.6}s`,
        }}
      >
        <rect x="28" y="72" width="8" height="24" fill="#7a5233" />
        <path d="M32 0l26 40H44l20 32H0l20-32H6Z" />
      </svg>
    ))}
  </div>
)

// The student walking the road.
export const Hiker = () => (
  <svg viewBox="0 0 50 66" className="scene-hiker" aria-hidden>
    <rect x="6" y="24" width="16" height="24" rx="6" fill="#b5432f" />
    <circle cx="27" cy="14" r="11" fill="#f2b98f" />
    <path d="M15 11q12-15 25 0l4 2H13z" fill="#ffc425" />
    <rect x="17" y="25" width="20" height="24" rx="8" fill="#3b4592" />
    <path d="m22 47-4 16M32 47l5 16" stroke="#12284a" strokeWidth="6" strokeLinecap="round" />
    <circle cx="31" cy="14" r="1.6" fill="#12284a" />
  </svg>
)
