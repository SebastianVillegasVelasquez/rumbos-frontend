import type { WelcomeStep } from '../../../shared/model/welcome.ts'

// A certificate step is an ordinary `moodle_activity` step whose activity is a
// `mod_customcert` one. Nothing in the step says so: the module type comes from what Moodle
// told the app about the course. Moodle alone decides who may open it and when; the app only
// words the step for it and keeps it after the final exam.

export const CERTIFICATE_MODNAME = 'customcert'

export const certificateCmidsOf = (
  activities: readonly { cmid: number; modname: string }[]
): ReadonlySet<number> =>
  new Set(
    activities
      .filter((activity) => activity.modname === CERTIFICATE_MODNAME)
      .map((activity) => activity.cmid)
  )

export const isCertificateStep = (step: WelcomeStep, certificates: ReadonlySet<number>): boolean =>
  step.type === 'moodle_activity' && certificates.has(step.cmid)

// A certificate placed before the final exam: the editor warns, nothing is refused.
export const certificateBeforeFinal = (
  steps: readonly WelcomeStep[],
  certificates: ReadonlySet<number>
): boolean => {
  const finalAt = steps.findIndex((step) => step.type === 'assessment' && step.purpose === 'final')
  return steps.slice(0, Math.max(0, finalAt)).some((step) => isCertificateStep(step, certificates))
}
