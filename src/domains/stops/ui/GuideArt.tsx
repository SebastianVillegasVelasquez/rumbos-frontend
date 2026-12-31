// Who receives the student at the first stop.
export const GuideArt = () => (
  <svg className="stop-guide-art" viewBox="0 0 200 230" aria-hidden>
    <g stroke="#12284a" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
      <rect x="34" y="132" width="46" height="90" rx="18" fill="#b5432f" />
      <path d="M56 232v-66q0-34 40-34t40 34v66z" fill="#3b4592" />
      <path d="M78 134l18 24 18-24" fill="#ffc425" />
      <g className="stop-guide-arm">
        <path d="M128 158q32-6 38-46" fill="none" strokeWidth="27" />
        <path d="M128 158q32-6 38-46" fill="none" stroke="#3b4592" strokeWidth="20" />
        <circle cx="168" cy="102" r="13" fill="#e8a878" />
      </g>
      <circle cx="98" cy="88" r="43" fill="#e8a878" />
      <path d="M56 76q42-20 85 0-3-44-43-44T56 76z" fill="#ffc425" />
      <path d="M42 78q56-26 114 0" fill="none" strokeWidth="12" />
      <path d="M42 78q56-26 114 0" fill="none" stroke="#ffc425" strokeWidth="6" />
      <path d="M83 106q16 15 32 0" fill="#fffdf8" />
    </g>
    <g className="stop-guide-eye" fill="#12284a">
      <circle cx="83" cy="91" r="5" />
      <circle cx="115" cy="91" r="5" />
    </g>
  </svg>
)
