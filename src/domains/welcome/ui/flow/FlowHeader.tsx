import type { FlowMode } from '../../../flow/index.ts'
import { ArrowLeft, Maximize2 } from 'lucide-react'
import { Button } from '../../../../components/ui/Button.tsx'
import { es } from '../../../../i18n/es.ts'
import { GameControls } from './GameHud.tsx'
import type { Dispatch } from 'react'
import type { FlowEvent, FlowState } from '../../../flow/index.ts'

const text = es.flow

// Back, which step this is, and what can be done with the whole flow.
export const FlowHeader = ({
  state,
  total,
  kindName,
  mode,
  dispatch,
  onEnterFullscreen,
  pendingExam,
}: {
  state: FlowState
  total: number
  kindName: string
  mode: FlowMode
  dispatch: Dispatch<FlowEvent>
  onEnterFullscreen: (() => void) | null
  // The simulated check-in still without a result; -1 when there is none.
  pendingExam: number
}) => {
  const skipVisible = mode === 'preview' && pendingExam === -1
  const jumpVisible = pendingExam !== -1 && pendingExam !== state.index
  return (
    <header className="flow-card-head">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        {state.index > 0 && (
          <Button
            variant="surface"
            size="sm"
            dense
            aria-label={text.back}
            onClick={() => dispatch({ type: 'back' })}
          >
            <ArrowLeft size={16} strokeWidth={3} aria-hidden />
          </Button>
        )}
        <p className="flow-pill mr-auto text-sm font-bold">
          {/* A phone has room for the count only; the full line is still read out. */}
          <span className="max-sm:sr-only">{text.stepLine(state.index + 1, total, kindName)}</span>
          <span aria-hidden className="sm:hidden">
            {state.index + 1}/{total}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <GameControls />
          {onEnterFullscreen && (
            <Button variant="surface" size="sm" dense onClick={onEnterFullscreen}>
              <Maximize2 size={16} strokeWidth={2.5} aria-hidden />
              {/* Icon only on a narrow window; the name stays for assistive tech. */}
              <span className="max-[480px]:sr-only">{es.welcome.fullscreen}</span>
            </Button>
          )}
          {jumpVisible && (
            <Button
              variant="surface"
              size="sm"
              dense
              onClick={() => dispatch({ type: 'jump', index: pendingExam })}
            >
              {text.jumpToExam}
            </Button>
          )}
          {(mode === 'review' || skipVisible) && (
            <Button variant="surface" size="sm" dense onClick={() => dispatch({ type: 'close' })}>
              {mode === 'review' ? text.close : text.skipPreview}
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
