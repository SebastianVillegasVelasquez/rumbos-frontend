import type { ClosingStatus } from '../../assessment/closingStatus.ts'

// The backend's word on the journey decides the stamp. Anything short of a pass,
// including no answer, is only a visit.
export const stampFor = (status: Pick<ClosingStatus, 'outcome'> | undefined) => {
  const final = status?.outcome?.final.status
  return final === 'passed' || final === 'not_required_passed_checkin' ? 'passed' : 'visited'
}

export type StampOutcome = ReturnType<typeof stampFor>

// The author's own picture for an outcome, or null: the app then draws the stamp. One picture
// never stands in for the other outcome.
export const stampPictureId = (
  step: { passedAssetId?: string | null; visitedAssetId?: string | null },
  outcome: StampOutcome
): string | null => (outcome === 'passed' ? step.passedAssetId : step.visitedAssetId) || null
