interface Props {
  title: string
  pinned: boolean
  onToggle(): void
}

export const PinButton = ({ title, pinned, onToggle }: Props) => (
  <button type="button" class="pin" aria-label={`Pin ${title}`} aria-pressed={pinned} onClick={onToggle}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 3h8l-1 7 3 4H6l3-4zM12 14v7" />
    </svg>
  </button>
)
