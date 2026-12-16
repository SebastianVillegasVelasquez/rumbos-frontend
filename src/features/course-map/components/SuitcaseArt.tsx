import type { ReactNode } from 'react'

const STICKERS: ReactNode[] = [
  <g key="star">
    <circle cx="160" cy="215" r="25" fill="#fff" />
    <path d="M160 198l5 11 12 1-9 9 3 12-11-6-11 6 3-12-9-9 12-1z" fill="#ffc425" />
  </g>,
  <g key="tag">
    <rect x="196" y="190" width="62" height="36" rx="8" fill="#3b4592" />
    <path d="M208 208h38" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
  </g>,
  <g key="hill">
    <circle cx="235" cy="254" r="23" fill="#1f6b4f" />
    <path d="M220 263l12-20 7 11 5-7 9 16z" fill="#fff" />
  </g>,
  <g key="pill">
    <rect x="135" y="247" width="56" height="30" rx="15" fill="#fee5b0" />
    <path d="M148 262h30" stroke="#12284a" strokeWidth="5" strokeLinecap="round" />
  </g>,
  <g key="sun">
    <circle cx="327" cy="245" r="21" fill="#fff" />
    <circle cx="327" cy="245" r="9" fill="#ffc425" />
  </g>,
  <g key="ribbon">
    <path d="M55 226h30l-6 34-9-8-9 8z" fill="#fff" />
    <circle cx="70" cy="224" r="16" fill="#3b4592" />
  </g>,
]

// Stickers appear in step with the share of lessons packed.
export const SuitcaseArt = ({
  packed,
  total,
  shut,
}: {
  packed: number
  total: number
  shut: boolean
}) => {
  const shown = total > 0 ? Math.ceil((packed / total) * STICKERS.length) : 0
  return (
    <svg className={`case-svg ${shut ? 'case-shut' : ''}`} viewBox="0 0 400 300" aria-hidden>
      <g className="case-lid">
        <rect x="56" y="30" width="288" height="124" rx="22" fill="#8f3122" />
        <rect x="72" y="46" width="256" height="100" rx="14" fill="#fee5b0" />
        <path d="M72 66L328 126M328 66L72 126" stroke="#e8c979" strokeWidth="5" />
      </g>
      <path
        d="M160 152v-14a14 14 0 0 1 14-14h52a14 14 0 0 1 14 14v14"
        fill="none"
        stroke="#e9b01e"
        strokeWidth="11"
      />
      <rect x="40" y="148" width="320" height="142" rx="26" fill="#b5432f" />
      <rect x="40" y="148" width="320" height="30" rx="15" fill="#d1583f" />
      <rect x="92" y="148" width="22" height="142" fill="#ffc425" />
      <rect x="286" y="148" width="22" height="142" fill="#ffc425" />
      {STICKERS.slice(0, shown).map((sticker, i) => (
        <g key={i} className="case-sticker" style={{ animationDelay: `${0.2 + i * 0.18}s` }}>
          {sticker}
        </g>
      ))}
    </svg>
  )
}
