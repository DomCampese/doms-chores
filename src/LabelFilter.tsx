import { useEffect, useRef, useState } from 'preact/hooks'
import { LIMITS } from '../shared/chores'
import type { LabelCount } from '../shared/labels'
import { labelMatches } from './LabelField'
import { filterPath } from './filtering'
import { ShareButton } from './ShareButton'
import './LabelFilter.css'

interface Props {
  name: 'Filter' | 'More'
  labels: LabelCount[]
  onPick(label: string): void
}

/** A link, and the labels it opens. */
export function LabelFilter({ name, labels, onPick }: Props) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const wrapper = useRef<HTMLDivElement>(null)
  const found = labels.filter(({ label }) => labelMatches(label, text.trim()))

  useEffect(() => {
    if (!open) return
    const closeOutside = (e: Event) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
    }
  }, [open])

  function pick(label: string) {
    setOpen(false)
    onPick(label)
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'Escape') return
    setOpen(false)
    wrapper.current?.querySelector('button')?.focus()
  }

  return (
    <div ref={wrapper} class="label-filter" onKeyDown={onKeyDown}>
      <button type="button" class="link" aria-expanded={open} onClick={() => {
        setText('')
        setOpen(!open)
      }}>
        {name === 'Filter' && <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 5h16M5 10h10M8 15h4" /></svg>}
        <span>{name}</span>
      </button>
      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (text.trim() && found.length > 0) pick(found[0].label)
          }}
        >
          <input
            aria-label="Find a label"
            placeholder="Find a label"
            autocomplete="off"
            enterkeyhint="search"
            maxLength={LIMITS.label}
            value={text}
            onInput={(e) => setText(e.currentTarget.value)}
          />
          <ul>
            {found.map(({ label, count }) => (
              <li key={label.toLowerCase()}>
                <button type="button" onClick={() => pick(label)}>{label} <small aria-label={count === 1 ? '1 chore' : `${count} chores`}>{count}</small></button>
              </li>
            ))}
          </ul>
          {found.length === 0 && <p>No label starts with that.</p>}
        </form>
      )}
    </div>
  )
}

interface ActiveProps {
  label: string
  onClear(): void
}

export const ActiveFilter = ({ label, onClear }: ActiveProps) => (
  <div class="active-filter">
    <button type="button" class="light" aria-label={`Stop filtering by ${label}`} onClick={onClear}>
      {label}
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3 3 17" /></svg>
    </button>
    <ShareButton class="link" title={`${label} chores`} path={filterPath(label)} />
  </div>
)
