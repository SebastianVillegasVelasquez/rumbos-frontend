import { BookOpen, Flag, Headphones, MessageCircle, PenLine, Puzzle } from 'lucide-react'

const ICONS: Record<string, typeof Flag> = {
  listening: Headphones,
  reading: BookOpen,
  use_of_english: Puzzle,
  writing: PenLine,
  // Answered in writing: a microphone would promise a recording.
  speaking: MessageCircle,
}

export const sectionIcon = (key: string) => ICONS[key] ?? Flag
