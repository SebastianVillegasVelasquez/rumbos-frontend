// Mirrors the backend's camelCase JSON (app/schemas in rumbos-backend).

export type MapJourneyText = MapCongratulationsText

export interface MapCongratulationsText {
  title?: string | null
  body?: string | null
  ctaLabel?: string | null
}

export interface MapCongratulations {
  checkin?: MapCongratulationsText | null
  final?: MapCongratulationsText | null
}

export type TrainerLevel = 'A1' | 'A2' | 'B1' | 'B2'

export interface MapTrainer {
  enabled: boolean
  language: 'en'
  level: TrainerLevel
}

export interface AssessmentRules {
  formId: string
  maxAttempts: number
  timeLimitMin: number
}

export interface MapAssessments {
  enabled: boolean
  checkIn: AssessmentRules
  final: AssessmentRules
  // A pass is strictly above (gt) or at least (gte) this percent.
  passPercent: number
  passOperator: 'gt' | 'gte'
  // A pass in the check-in or the final completes the course (through Moodle).
  exemption: { enabled: boolean }
}
