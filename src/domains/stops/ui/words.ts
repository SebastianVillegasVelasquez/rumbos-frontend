import { es } from '../../../i18n/es.ts'
import type { StopView } from './types.ts'

export const startLabel = (stop: StopView) =>
  ({ new: es.stops.start, started: es.stops.resume, done: es.stops.review })[stop.state]

export const missionOf = (stop: StopView) => {
  if (stop.state === 'done') return es.stops.done
  if (stop.state === 'started') return es.stops.started
  return stop.mission ?? (stop.tracked ? es.stops.noMission : es.stops.noMissionUntracked)
}
