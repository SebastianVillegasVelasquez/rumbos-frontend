import { Button } from '../../../components/ui/Button.tsx'
import { Card } from '../../../components/ui/Card.tsx'
import { esCongratulations } from '../../../i18n/congratulations.es.ts'
import type { MapCongratulations } from '../../../shared/model/assessments.ts'
import { congratulationsValues, remainingContent } from '../domain/closingJourney.ts'
import type { ClosingStatus } from '../domain/closingStatus.ts'
import { resolveCongratulations } from '../domain/congratulations.ts'
import { CongratulationsScreen, ExhaustedScreen } from './CongratulationsScreen.tsx'
import type { JourneyScreen } from '../domain/journeyScreens.ts'
import {
  exhaustedText,
  type JourneySettings,
  type ResolvedJourneyText,
} from '../domain/journeyTexts.ts'

// The full-stage screen a student reaches by the journey: congratulations after a passed
// check-in or final, or the "review the content again" screen. What it says comes from the
// backend's status (the score and the threshold) and the author's text; what the buttons do is
// decided by the caller. `simulated` draws the same screens for an editor's simulation.
export const JourneyOverlay = ({
  screen,
  congratulations,
  status,
  onContinue,
  simulated = false,
  journeyTexts,
}: {
  screen: JourneyScreen
  congratulations: MapCongratulations | null | undefined
  status: ClosingStatus | null
  onContinue: () => void
  simulated?: boolean
  journeyTexts?: JourneySettings | null
}) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label={esCongratulations.screenLabel}
    className="absolute inset-0 z-40 flex items-center justify-center overflow-auto bg-paper"
  >
    {screen === 'exhausted' ? (
      <ExhaustedScreen text={exhaustedText(journeyTexts)} onContinue={onContinue} />
    ) : (
      <CongratulationsScreen
        simulated={simulated}
        onContinue={onContinue}
        text={resolveCongratulations(
          screen === 'congrats_checkin' ? 'checkin' : 'final',
          congratulations,
          congratulationsValues(status, screen === 'congrats_checkin' ? 'checkin' : 'final'),
          status?.outcome?.checkin?.passOperator ?? null
        )}
      />
    )}
  </div>
)

// A card over the foot of the map: the journey's next step, without taking the map away.
// `inline` places it in the page instead, for the editor's preview.
export const MapCard = ({
  testId,
  title,
  body,
  cta,
  onPress,
  inline = false,
  announce = false,
}: {
  testId: string
  title: string
  body: string
  cta: string
  onPress: () => void
  inline?: boolean
  // A card that appears by itself (the closing, once the last activity completes) is spoken by
  // a screen reader; one the student asked for is not.
  announce?: boolean
}) => (
  <div
    className={
      inline
        ? 'flex justify-center'
        : 'pointer-events-none absolute inset-x-0 bottom-24 z-30 flex justify-center px-3'
    }
  >
    <Card
      data-testid={testId}
      role={announce ? 'status' : 'region'}
      aria-label={title}
      className="pointer-events-auto flex max-w-md flex-col items-start gap-2 p-4 text-ink"
    >
      <p className="font-heading text-lg font-extrabold">{title}</p>
      <p className="whitespace-pre-line text-sm font-semibold">{body}</p>
      <Button onClick={onPress}>{cta}</Button>
    </Card>
  </div>
)

// Once the required content is done: a card that offers the closing. It never opens the
// closing by itself; the student presses the button. `failure` stands in for the result screen
// when a simulated attempt was failed from the panel, which shows none.
export const ClosingCard = ({
  status,
  onOpen,
  failure = null,
}: {
  status: ClosingStatus
  onOpen: () => void
  failure?: { title: string; body: string } | null
}) => {
  const text = esCongratulations.journey
  const left = remainingContent(status)
  return (
    <MapCard
      testId="closing-card"
      title={failure?.title ?? text.closingCardTitle}
      body={
        failure?.body ??
        (left !== null && left > 0 ? text.closingRemaining(left) : text.closingCardBody)
      }
      cta={text.closingCardCta}
      onPress={onOpen}
      announce
    />
  )
}

// After a failed check-in, on the map: how to get to the final exam.
export const RouteCard = ({
  text,
  onDismiss,
  inline = false,
}: {
  text: ResolvedJourneyText
  onDismiss: () => void
  inline?: boolean
}) => (
  <MapCard
    testId="route-card"
    title={text.title}
    body={text.body}
    cta={text.ctaLabel}
    onPress={onDismiss}
    inline={inline}
  />
)
