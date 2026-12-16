import type { ClosingStatus } from '../../assessment/closingStatus.ts'

// The backend's word on the journey decides the stamp. Anything short of a pass,
// including no answer, is only a visit.
export const stampFor = (status: Pick<ClosingStatus, 'outcome'> | undefined) => {
  const final = status?.outcome?.final.status
  return final === 'passed' || final === 'not_required_passed_checkin' ? 'passed' : 'visited'
}
