import { contentErrorMessage } from '../../domains/content/ui/index.ts'
import {
  contentBytes,
  learnFromBubbles,
  learnFromCreated,
  learnFromCreateFailure,
  useContentSupported,
  markContentSeen,
  shouldAutoOpen,
  useWidgetsEnabled,
} from '../../domains/content/index.ts'
import { useEffect, useState } from 'react'
import type { Content } from '../../shared/model/content.ts'
import { ApiError } from '../../shared/api/client.ts'
import { viewerStorage } from '../../shared/viewerStorage.ts'
import type { RenderableBubble, RenderableBubble as Bubble } from '../../shared/model/bubbles.ts'
import { useHostOverlayOpen } from '../../shared/hostOverlay.ts'
import { es } from '../../i18n/es.ts'
import type { ExitPreview } from '../shell/viewMode.ts'
import type { LevelEdits } from './useLevelEdits.ts'

// The content bubbles: the one being read and, for the editor, the one being written.
export const useContentBubbles = ({
  courseMapId,
  storedBubbles,
  bubbles,
  exitPreview,
  autoOpen,
  createBubble,
  updateBubble,
}: {
  courseMapId: string | null
  // As the server sent them; undefined while the map loads.
  storedBubbles: RenderableBubble[] | undefined
  bubbles: Bubble[]
  exitPreview: ExitPreview
  // Whether an unseen content may open by itself now.
  autoOpen: boolean
} & Pick<LevelEdits, 'createBubble' | 'updateBubble'>) => {
  // The content bubble open in the viewer. "Seen" lives in localStorage and is
  // read on every render; the counter only makes opening one re-render.
  const [openContentId, setOpenContentId] = useState<string | null>(null)
  const [, setSeenTick] = useState(0)
  const widgetsEnabled = useWidgetsEnabled()
  const openContentBubble = openContentId
    ? (bubbles.find((bubble) => bubble.id === openContentId) ?? null)
    : null

  const openContent = (bubble: Bubble) => {
    if (!bubble.content) return
    setOpenContentId(bubble.id)
    // The editor looking at the student view is not a student: leave "seen" alone.
    if (!exitPreview) {
      markContentSeen(viewerStorage(), bubble.id, bubble.content)
      setSeenTick((tick) => tick + 1)
    }
  }

  // A backend that sends `kind` speaks content bubbles (see contentSupport.ts).
  useEffect(() => {
    if (storedBubbles) learnFromBubbles(storedBubbles)
  }, [storedBubbles])

  // First visit: the first unseen auto-open content of a level opens by itself,
  // once per level visit, for students only (never the editor's own preview).
  // The welcome curtain goes first: an auto-opening content waits for it to close.
  // Derived, not an effect: it is shown until the first close handles the level.
  const overlayOpen = useHostOverlayOpen()
  const [autoHandledLevel, setAutoHandledLevel] = useState<string | null>(null)
  const autoCandidate =
    autoOpen && courseMapId && !overlayOpen && autoHandledLevel !== courseMapId
      ? ([...bubbles]
          .sort((a, b) => a.sequence - b.sequence)
          .find(
            (bubble) => bubble.content && shouldAutoOpen(viewerStorage(), bubble.id, bubble.content)
          ) ?? null)
      : null
  const shownContentBubble = openContentBubble ?? autoCandidate
  // An auto-opened content counts as seen once it is closed: marking it while it
  // is up would make the candidate vanish on the next render.
  const closeContent = () => {
    if (shownContentBubble?.content && !exitPreview)
      markContentSeen(viewerStorage(), shownContentBubble.id, shownContentBubble.content)
    setOpenContentId(null)
    setAutoHandledLevel(courseMapId)
    setSeenTick((tick) => tick + 1)
  }

  // Editor: the content being written (a new one carries where it will go).
  const contentSupported = useContentSupported()
  const [contentEditor, setContentEditor] = useState<
    { mode: 'create'; x: number; y: number } | { mode: 'edit'; bubbleId: string } | null
  >(null)
  const [contentError, setContentError] = useState<string | null>(null)
  const editedBubble =
    contentEditor?.mode === 'edit'
      ? (bubbles.find((bubble) => bubble.id === contentEditor.bubbleId) ?? null)
      : null
  const closeContentEditor = () => {
    setContentEditor(null)
    setContentError(null)
  }
  const saveContent = (content: Content) => {
    if (!contentEditor) return
    setContentError(null)
    if (contentEditor.mode === 'create') {
      createBubble.mutate(
        { kind: 'content', content, x: contentEditor.x, y: contentEditor.y },
        {
          onSuccess: (bubble) => {
            learnFromCreated(bubble)
            if (bubble.kind === 'content') closeContentEditor()
            else setContentError(es.content.editor.errors.unsupported)
          },
          onError: (error) => {
            if (error instanceof ApiError)
              learnFromCreateFailure({ status: error.status, code: error.detail.code })
            setContentError(contentErrorMessage(error))
            // The dialog says what went wrong; not the activity-placement banner.
            createBubble.reset()
          },
        }
      )
    } else {
      updateBubble.mutate(
        { bubbleId: contentEditor.bubbleId, input: { content } },
        {
          onSuccess: closeContentEditor,
          onError: (error) => setContentError(contentErrorMessage(error)),
        }
      )
    }
  }
  // What the level's other content bubbles weigh against the 1 MB allowance.
  const otherContentBytes = bubbles.reduce(
    (sum, bubble) =>
      bubble.content && bubble.id !== editedBubble?.id ? sum + contentBytes(bubble.content) : sum,
    0
  )

  return {
    openContent,
    shownContentBubble,
    closeContent,
    widgetsEnabled,
    contentSupported,
    contentEditor,
    setContentEditor,
    contentError,
    editedBubble,
    closeContentEditor,
    saveContent,
    otherContentBytes,
  }
}

export type ContentBubbles = ReturnType<typeof useContentBubbles>
