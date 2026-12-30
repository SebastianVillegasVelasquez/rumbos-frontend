import * as RadixPopover from '@radix-ui/react-popover'
import type { ReactNode } from 'react'

// Over the unfolded groups of the HUD (z-60), whose cards open it.
export const Popover = ({
  open,
  onOpenChange,
  trigger,
  children,
  align = 'center',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger: ReactNode
  children: ReactNode
  align?: 'start' | 'center' | 'end'
}) => (
  <RadixPopover.Root open={open} onOpenChange={onOpenChange}>
    <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
    <RadixPopover.Portal>
      <RadixPopover.Content
        align={align}
        sideOffset={8}
        collisionPadding={16}
        className="z-[70] max-w-[calc(100vw-2rem)] border-soft rounded-lg bg-surface p-3 shadow-sm focus:outline-none"
      >
        {children}
        <RadixPopover.Arrow className="fill-ink" />
      </RadixPopover.Content>
    </RadixPopover.Portal>
  </RadixPopover.Root>
)
