import type { ComponentProps } from 'react'
import * as RadixDialog from '@radix-ui/react-dialog'
import { LazySuitcaseScene } from './LazySuitcaseScene.tsx'

// The suitcase opened over the map, on the whole screen.
export const SuitcaseDialog = ({
  open,
  onOpenChange,
  ...scene
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
} & Omit<ComponentProps<typeof LazySuitcaseScene>, 'onClose' | 'heading'>) => (
  <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
    <RadixDialog.Portal>
      <RadixDialog.Content
        aria-describedby={undefined}
        className="case-scene fixed inset-0 z-50 focus:outline-none"
      >
        <LazySuitcaseScene
          {...scene}
          heading={RadixDialog.Title}
          onClose={() => onOpenChange(false)}
        />
      </RadixDialog.Content>
    </RadixDialog.Portal>
  </RadixDialog.Root>
)
