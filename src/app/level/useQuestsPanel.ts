import { readQuestsOpen, rememberQuestsOpen } from '../../domains/quests/index.ts'
import { useState } from 'react'
import { viewerStorage } from '../../shared/viewerStorage.ts'

const isWideViewport = () => window.matchMedia('(min-width: 640px)').matches

// Misiones. The side panel's state is remembered; a bottom sheet always
// starts closed (see questsPreference).
export const useQuestsPanel = () => {
  const [questsOpen, setQuestsOpen] = useState(
    () => isWideViewport() && readQuestsOpen(viewerStorage())
  )
  const [activeQuestBubbleId, setActiveQuestBubbleId] = useState<string | null>(null)
  const setQuests = (open: boolean) => {
    setQuestsOpen(open)
    if (isWideViewport()) rememberQuestsOpen(open, viewerStorage())
  }
  const toggleQuests = () => setQuests(!questsOpen)
  const closeQuests = () => setQuests(false)
  return { questsOpen, toggleQuests, closeQuests, activeQuestBubbleId, setActiveQuestBubbleId }
}

export type QuestsPanel = ReturnType<typeof useQuestsPanel>
