import type { LucideIcon } from 'lucide-react'

export interface BagItem {
  key: string
  title: string
  Icon: LucideIcon
}

// The keepsakes in the suitcase, one row each. With `onPick` a row takes the student back to
// its stop (the road); without it the rows are just the list (the map).
export const BagList = ({
  items,
  onPick,
  opens = () => true,
}: {
  items: readonly BagItem[]
  onPick?: (key: string) => void
  // Which rows can be picked; the others stay plain.
  opens?: (key: string) => boolean
}) => (
  <ul className="cv-bag-list">
    {items.map(({ key, title, Icon }) => (
      <li key={key}>
        {onPick && opens(key) ? (
          <button type="button" onClick={() => onPick(key)}>
            <Icon size={22} strokeWidth={2.5} aria-hidden />
            {title}
          </button>
        ) : (
          <span className="cv-bag-row">
            <Icon size={22} strokeWidth={2.5} aria-hidden />
            {title}
          </span>
        )}
      </li>
    ))}
  </ul>
)
