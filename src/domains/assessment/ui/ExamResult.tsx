import { CheckCircle2, Clock, Info, Trophy } from 'lucide-react'
import { useEffect, useRef, type CSSProperties } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { esAssessment } from '../../../i18n/assessment.es.ts'
import { burst } from '../../../fx/confetti.ts'
import { sectionsToReview } from '../domain/sectionsToReview.ts'
import { failureText, type JourneySettings } from '../domain/journeyTexts.ts'
import type { SimulatedOutcome } from '../domain/simulation.ts'
import type { AssessmentPolicy, AssessmentPurpose, AssessmentResult } from '../domain/types.ts'

const text = esAssessment.result

// A bar as long as the percent. The number always sits beside it, so it is a shape and a word,
// never a color.
const Bar = ({ percent, low = false }: { percent: string; low?: boolean }) => (
  <span
    className="exam-bar"
    data-low={low}
    style={{ '--percent': `${Math.max(0, Math.min(100, Number(percent)))}%` } as CSSProperties}
    aria-hidden
  >
    <span />
  </span>
)

const Row = ({ name, note, percent }: { name: string; note?: string; percent: string }) => (
  <li className="exam-row">
    <span className="min-w-0 font-bold">
      {name}
      {note && <span className="ml-2 text-sm font-medium text-ink-soft">{note}</span>}
    </span>
    <span className="exam-percent">{text.percent(percent)}</span>
    <Bar percent={percent} />
  </li>
)

const sectionName = (key: string) =>
  esAssessment.sections[key as keyof typeof esAssessment.sections] ?? key

const inWords = new Intl.ListFormat('es', { type: 'conjunction' })

// What the passback is doing, as true as the backend says it: "completado" appears
// only when the sync is done, never on a guess.
const SyncNote = ({ result }: { result: AssessmentResult }) => {
  const state = result.sync.state
  if (!result.passed || state === 'not_required') return null
  const icon =
    state === 'synced' ? (
      <CheckCircle2 size={18} strokeWidth={2.5} aria-hidden />
    ) : state === 'pending' ? (
      <Clock size={18} strokeWidth={2.5} aria-hidden />
    ) : (
      <Info size={18} strokeWidth={2.5} aria-hidden />
    )
  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-md bg-primary-tint p-3 font-semibold"
    >
      <span className="mt-0.5 flex-none">{icon}</span>
      <span>{text.sync[state]}</span>
    </p>
  )
}

// The result screen. It shows the percent, the pass statement, the band, the profile
// by section and the module map; never which answers were right (the server does not
// send them, and three attempts on one form would leak the key).
export const ExamResult = ({
  purpose,
  result,
  preview,
  onAgain,
  policy,
  simulated,
  journeyTexts,
}: {
  purpose: AssessmentPurpose
  result: AssessmentResult
  preview: boolean
  // Offered on the final exam only, while attempts remain.
  onAgain?: () => void
  // The pass rule, to say what the congratulations rest on; without it the plain sentence.
  policy?: AssessmentPolicy
  // An editor's simulation: the result is synthetic, so nothing here may start an attempt,
  // send a report or look like a student's result.
  simulated?: { outcome: SimulatedOutcome } | null
  // The map's own words for a failed final; without them, Rumbos' copy.
  journeyTexts?: JourneySettings | null
}) => {
  const left = Math.max(0, result.attempts.max - result.attempts.used)
  // The rule this attempt was graded with; the policy's where an older backend sends none.
  const threshold: number | null = result.pass_percent ?? policy?.pass_percent ?? null
  const strict = (result.pass_operator ?? policy?.pass_operator) !== 'gte'
  // A failed final attempt says which one it was and what is left.
  const failure =
    purpose === 'final' && !result.passed
      ? failureText(journeyTexts, {
          attempt: result.attempts.used,
          max: result.attempts.max,
          threshold,
        })
      : null
  const statement = result.passed
    ? threshold !== null
      ? text.congrats[purpose](result.percent, threshold, strict)
      : text.passed
    : (failure?.body ?? text.notPassedCheckIn)
  const title = failure?.title ?? (purpose === 'check_in' ? text.checkInTitle : text.title)
  // The result is the screen's news: focus its heading when a (new) result is drawn.
  const shown = `${result.percent}|${result.passed}|${simulated?.outcome ?? ''}`
  useEffect(() => {
    if (simulated) document.getElementById('exam-result-title')?.focus()
  }, [shown, simulated])
  // A final that was passed is celebrated, once.
  const scoreRef = useRef<HTMLParagraphElement>(null)
  const celebrated = purpose === 'final' && result.passed
  useEffect(() => {
    if (!celebrated) return
    const timer = window.setTimeout(() => scoreRef.current && burst(scoreRef.current, 40), 700)
    return () => window.clearTimeout(timer)
  }, [celebrated, shown])
  // Where the next points are. The check-in is a starting point: it asks for nothing.
  const review =
    purpose === 'final' ? sectionsToReview(result.by_section, result.passed ? 1 : 2) : []
  return (
    <div className="flex flex-col gap-5" data-simulated={simulated ? 'true' : undefined}>
      {simulated && (
        <p
          role="note"
          data-testid="simulation-banner"
          className="rounded-md border-2 border-dashed border-sun-dark bg-sun-tint p-3 font-extrabold text-sun-dark"
        >
          {esAssessment.simulation.banner}
        </p>
      )}
      <div className="flex flex-col gap-1">
        <h2 tabIndex={-1} id="exam-result-title" className="flow-title font-heading font-extrabold">
          {title}
        </h2>
        {purpose === 'check_in' && <p className="flow-prose">{text.checkInBody}</p>}
      </div>

      {preview && (
        <p role="note" className="rounded-md bg-sun-tint p-3 font-semibold text-sun-dark">
          {esAssessment.previewResult}
        </p>
      )}

      {result.status === 'expired' && (
        <p role="status" className="rounded-md bg-sun-tint p-3 font-semibold text-sun-dark">
          {esAssessment.result.expired}
        </p>
      )}

      <div className="exam-result">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-end gap-x-5 gap-y-1">
            <p ref={scoreRef} className="exam-score font-heading font-extrabold">
              {text.percent(result.percent)}
            </p>
            <p className="pb-1 text-lg font-bold">{text.band(text.bands[result.band])}</p>
          </div>
          <div className="exam-total" data-mark={purpose === 'final' && threshold !== null}>
            <Bar percent={result.percent} low={!result.passed} />
            {purpose === 'final' && threshold !== null && (
              <p className="exam-mark" style={{ '--mark': `${threshold}%` } as CSSProperties}>
                <span>{text.passMark(threshold, strict)}</span>
              </p>
            )}
          </div>
          <div
            className={`flex items-start gap-3 rounded-md p-3 ${result.passed ? 'bg-leaf-tint' : 'bg-surface-muted'}`}
          >
            {result.passed && (
              <Trophy
                size={24}
                strokeWidth={2.25}
                aria-hidden
                className="mt-0.5 flex-none text-leaf-dark"
              />
            )}
            <p
              role="status"
              aria-live="polite"
              className="flow-prose whitespace-pre-line font-semibold"
            >
              {statement}
            </p>
          </div>
          {review.length > 0 && (
            <p className="flow-prose rounded-md bg-sun-tint p-3 text-sun-dark">
              <strong>{result.passed ? text.reviewPassed : text.reviewFailed}</strong>{' '}
              {inWords.format(review.map(sectionName))}. {text.reviewWhy(review.length)}
            </p>
          )}
          {simulated?.outcome === 'boundary' && policy && (
            <p className="flow-prose font-semibold">
              {esAssessment.simulation.boundaryNote(policy.pass_percent, strict)}
            </p>
          )}
          {simulated && !result.passed && (
            <p className="flow-prose">{esAssessment.simulation.failNote}</p>
          )}
          {!preview && <SyncNote result={result} />}
        </div>

        <section aria-labelledby="exam-profile" className="flex flex-col gap-2">
          <h3 id="exam-profile" className="text-lg font-extrabold">
            {text.profile}
          </h3>
          <ul className="flex flex-col gap-3">
            {result.by_section.map((section) => (
              <Row
                key={section.key}
                name={sectionName(section.key)}
                note={text.weight(section.weight)}
                percent={section.percent}
              />
            ))}
          </ul>
        </section>
      </div>

      {result.by_module.length > 0 && (
        <section aria-labelledby="exam-modules" className="flex flex-col gap-2">
          <h3 id="exam-modules" className="text-lg font-extrabold">
            {text.modules}
          </h3>
          <ul className="exam-modules">
            {result.by_module.map((module) => (
              <Row key={module.module} name={module.module} percent={module.percent} />
            ))}
          </ul>
        </section>
      )}

      <p className="text-sm text-ink-soft">
        {text.attempts(result.attempts.used, result.attempts.max)}
        {result.gain !== null && ` · ${text.gain(result.gain)}`}
      </p>
      <p className="text-sm text-ink-soft">{text.noAnswers}</p>

      {/* No new attempt in a simulation: it would be a real call. */}
      {!simulated && onAgain && left > 0 && !result.passed && (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={onAgain}>
            {text.again}
          </Button>
        </div>
      )}
    </div>
  )
}
