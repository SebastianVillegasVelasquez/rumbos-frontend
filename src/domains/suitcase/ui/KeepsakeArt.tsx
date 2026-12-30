import type { ReactNode } from 'react'
import type { KeepsakeKind } from '../domain/keepsake.ts'

const INK = '#12284a'

// Each keepsake as the thing it is: a film, a document, a cassette, a diploma…
const ART: Record<KeepsakeKind, ReactNode> = {
  video: (
    <>
      <rect x="10" y="36" width="76" height="48" rx="8" fill="#3b4592" />
      <path d="M10 34 82 14l4 15-72 20Z" fill="#fff" />
      <path d="m24 30 10 12M44 25l10 12M64 19l10 12" stroke={INK} strokeWidth="8" />
      <path d="M41 48v24l22-12Z" fill="#ffc425" />
    </>
  ),
  pdf: (
    <>
      <path d="M20 8h40l18 18v62H20Z" fill="#fff" />
      <path d="M60 8v18h18Z" fill="#c9d5e6" />
      <path d="M30 38h36M30 50h36M30 62h22" stroke="#8fa3bf" strokeWidth="5" />
      <rect x="12" y="68" width="42" height="18" rx="5" fill="#b5432f" />
      <path d="M22 77h22" stroke="#fff" strokeWidth="5" />
    </>
  ),
  html: (
    <>
      <rect x="8" y="22" width="80" height="54" rx="9" fill="#fee5b0" />
      <rect x="18" y="30" width="60" height="16" rx="4" fill="#b5432f" />
      <circle cx="33" cy="59" r="9" fill={INK} />
      <circle cx="63" cy="59" r="9" fill={INK} />
      <circle cx="33" cy="59" r="3.5" fill="#fff" />
      <circle cx="63" cy="59" r="3.5" fill="#fff" />
      <path d="M42 59h12" stroke={INK} strokeWidth="4" />
    </>
  ),
  certificate: (
    <>
      <rect x="8" y="16" width="80" height="54" rx="6" fill="#fff" />
      <rect
        x="14"
        y="22"
        width="68"
        height="42"
        rx="3"
        fill="none"
        stroke="#ffc425"
        strokeWidth="4"
      />
      <path d="M26 36h44M34 48h20" stroke="#8fa3bf" strokeWidth="5" />
      <path d="m60 66-6 24 12-6 12 6-6-24Z" fill="#b5432f" />
      <circle cx="66" cy="60" r="13" fill="#ffc425" stroke="#fff" strokeWidth="3" />
    </>
  ),
  activity: (
    <>
      <circle cx="48" cy="50" r="38" fill="#1f6b4f" />
      <circle cx="48" cy="50" r="29" fill="#fff" />
      <path d="m62 34-8 22-22 10 8-22Z" fill="#b5432f" />
      <path d="m40 44 14 12-22 10Z" fill="#c9d5e6" />
      <circle cx="48" cy="50" r="4" fill={INK} />
    </>
  ),
  exam: (
    <>
      <path d="M28 14h40v26a20 20 0 0 1-40 0Z" fill="#ffc425" />
      <path
        d="M28 20H14c0 16 6 24 16 24M68 20h14c0 16-6 24-16 24"
        fill="none"
        stroke="#ffc425"
        strokeWidth="6"
      />
      <path d="M48 58v14" stroke="#e9b01e" strokeWidth="9" />
      <rect x="28" y="72" width="40" height="14" rx="4" fill="#b5432f" />
      <path d="m38 34 8 8 14-16" fill="none" stroke={INK} strokeWidth="6" />
    </>
  ),
  stamp: (
    <>
      <rect x="18" y="8" width="60" height="80" rx="8" fill="#8f3122" />
      <rect
        x="24"
        y="14"
        width="48"
        height="68"
        rx="4"
        fill="none"
        stroke="#e9b01e"
        strokeWidth="2"
      />
      <circle cx="48" cy="42" r="17" fill="none" stroke="#ffc425" strokeWidth="4" />
      <path
        d="M31 42h34M48 25c-10 10-10 24 0 34 10-10 10-24 0-34Z"
        fill="none"
        stroke="#ffc425"
        strokeWidth="3"
      />
      <path d="M36 70h24" stroke="#ffc425" strokeWidth="5" />
    </>
  ),
  quiz: (
    <>
      <path d="M10 18h76v46H50L34 82V64H10Z" fill="#3f8a8c" />
      <path d="M40 34c0-10 17-10 17 0 0 7-9 6-9 13" fill="none" stroke="#fff" strokeWidth="6" />
      <circle cx="48" cy="56" r="3.5" fill="#fff" />
    </>
  ),
  lesson: (
    <>
      <rect x="20" y="8" width="58" height="80" rx="7" fill="#3f8a8c" />
      <rect x="20" y="8" width="13" height="80" rx="6" fill="#256466" />
      <rect x="42" y="22" width="27" height="20" rx="4" fill="#fff" />
      <path d="M48 32h15" stroke={INK} strokeWidth="4" />
      <path d="M62 60v34l-6-6-6 6V60Z" fill="#ffc425" />
    </>
  ),
}

export const KeepsakeArt = ({ kind }: { kind: KeepsakeKind }) => (
  <svg
    viewBox="0 0 96 96"
    className="case-art"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {ART[kind]}
  </svg>
)
