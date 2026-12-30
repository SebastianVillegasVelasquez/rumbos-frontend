import { useState } from 'react'
import { es } from '../../../../i18n/es.ts'
import { resolveImageUrl } from '../../../assets/index.ts'
import type { WelcomeStampStep } from '../../../../shared/model/welcome.ts'
import { ringText } from '../../domain/passport.ts'
import { stampPictureId, type StampOutcome } from '../../domain/stamp.ts'

const text = es.flow.stamp

// The stamp the app draws when the author uploaded no picture.
const DrawnStamp = ({
  course,
  level,
  outcome,
  date,
}: {
  course: string
  level: string | null
  outcome: StampOutcome
  date: string | null
}) => {
  const word = outcome === 'passed' ? text.passed : text.visited
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={[level, word].filter(Boolean).join(' · ')}>
      <defs>
        <filter id="passport-rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".85"
            numOctaves="2"
            seed="4"
            result="n"
          />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency=".55" seed="11" result="m" />
          <feColorMatrix
            in="m"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3.2 2.3"
            result="k"
          />
          <feComposite in="d" in2="k" operator="in" />
        </filter>
        <path id="passport-arc-top" d="M34 100A66 66 0 0 1 166 100" />
        <path id="passport-arc-bottom" d="M22 100A78 78 0 0 0 178 100" />
      </defs>
      <g filter="url(#passport-rough)" fill="currentColor" stroke="currentColor">
        <circle cx="100" cy="100" r="94" fill="none" strokeWidth="4" />
        <circle cx="100" cy="100" r="88" fill="none" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="58" fill="none" strokeWidth="3" />
        <g stroke="none" fontWeight="900" textAnchor="middle">
          <text fontSize="11" letterSpacing="1">
            <textPath href="#passport-arc-top" startOffset="50%">
              {ringText(course)}
            </textPath>
          </text>
          <text fontSize="11.5" letterSpacing="1.6">
            <textPath href="#passport-arc-bottom" startOffset="50%">
              {ringText([level, word].filter(Boolean).join(' · '))}
            </textPath>
          </text>
          <text x="25" y="106" fontSize="15">
            ★
          </text>
          <text x="175" y="106" fontSize="15">
            ★
          </text>
          {level && level.length <= 5 && (
            <text x="100" y="79" fontSize="26">
              {level.toLocaleUpperCase('es-CO')}
            </text>
          )}
        </g>
        <path
          d="M72 108c9-5 19-5 28 0 9-5 19-5 28 0V90c-9-5-19-5-28 0-9-5-19-5-28 0z M100 90v18"
          fill="none"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {date && (
          <>
            <rect x="50" y="118" width="100" height="20" rx="3" stroke="none" />
            <text
              className="passport-band"
              x="100"
              y="132.5"
              stroke="none"
              fontSize="12"
              fontWeight="900"
              textAnchor="middle"
            >
              {date.toLocaleUpperCase('es-CO')}
            </text>
          </>
        )}
      </g>
    </svg>
  )
}

// The ink on the paper: the author's picture, or the drawn stamp without one that loads.
export const StampMark = ({
  step,
  course,
  outcome,
  date,
}: {
  step: WelcomeStampStep
  course: string
  outcome: StampOutcome
  date: string | null
}) => {
  const pictureId = stampPictureId(step, outcome)
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set())
  const level = step.label?.trim() || null
  const word = outcome === 'passed' ? text.passed : text.visited
  return pictureId && !broken.has(pictureId) ? (
    <img
      src={resolveImageUrl(`/assets/${pictureId}`)}
      alt={[level, word].filter(Boolean).join(' · ')}
      data-stamp="custom"
      onError={() => setBroken(new Set(broken).add(pictureId))}
    />
  ) : (
    <div className="passport-stamp">
      <DrawnStamp course={course} level={level} outcome={outcome} date={date} />
    </div>
  )
}
