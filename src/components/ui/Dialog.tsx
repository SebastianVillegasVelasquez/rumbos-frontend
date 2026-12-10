import * as RadixDialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  size?: 'md' | 'lg'
}

export const Dialog = ({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
}: DialogProps) => (
  <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="fixed inset-0 z-40 bg-ink/50" />
      <RadixDialog.Content
        className={`fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2*var(--win-gap))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden border-strong rounded-lg bg-surface p-4 shadow-lg focus:outline-none sm:p-6 [@media(max-height:480px)]:p-3 ${
          size === 'lg'
            ? 'w-[min(calc(100vw-2*var(--win-gap)),var(--flow-column))] max-sm:portrait:h-dvh max-sm:portrait:max-h-none max-sm:portrait:w-screen max-sm:portrait:rounded-none'
            : 'w-[min(calc(100vw-2*var(--win-gap)),32rem)]'
        }`}
      >
        <div className="mb-4 flex shrink-0 items-start justify-between gap-4 [@media(max-height:480px)]:mb-2">
          <div className="min-w-0">
            <RadixDialog.Title className="font-heading text-xl font-extrabold text-ink">
              {title}
            </RadixDialog.Title>
            {description && (
              <RadixDialog.Description className="mt-1 text-sm text-ink-soft">
                {description}
              </RadixDialog.Description>
            )}
          </div>
          <RadixDialog.Close
            aria-label="Cerrar"
            className="border-soft inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-surface text-ink hover:bg-accent hover:text-on-accent"
          >
            <X size={20} strokeWidth={3} />
          </RadixDialog.Close>
        </div>
        {/* Only the body scrolls: the title, the close button and the actions stay put.
            The padding keeps focus rings from being clipped. */}
        <div className="-m-1 min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">{children}</div>
        {footer && (
          <div className="mt-4 flex shrink-0 flex-wrap justify-end gap-2 [@media(max-height:480px)]:mt-2">
            {footer}
          </div>
        )}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  </RadixDialog.Root>
)
