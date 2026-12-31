import { useState } from 'preact/hooks'
import { LIMITS } from '../shared/chores'
import './LabelField.css'

interface Props {
  label: string
  /** A label still being typed. The form uses it on submit, so it is not lost. */
  typed: string
  /** Labels already in use. */
  known: string[]
  onChange(label: string): void
  onType(text: string): void
}

/** Whether any word in the label starts with the text. */
export const labelMatches = (label: string, text: string) => ` ${label}`.toLowerCase().includes(` ${text.toLowerCase()}`)

/** The spelling already in use, if there is one. */
export const spellLabel = (text: string, known: string[]) =>
  known.find((label) => label.toLowerCase() === text.trim().toLowerCase()) ?? text.trim()

const NONE = -1

/** Works like the calendar's PeopleField, with one pick instead of several. */
export function LabelField({ label, typed, known, onChange, onType }: Props) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(NONE)
  const text = typed.trim()
  const found = known.filter((other) => labelMatches(other, text))
  const isNew = text !== '' && !known.includes(spellLabel(text, known))
  const options = isNew ? [...found, text] : found
  const showing = open && options.length > 0

  function type(value: string) {
    onType(value.trimStart())
    setActive(value.trim() ? 0 : NONE)
    setOpen(true)
  }

  function pick(picked: string) {
    onChange(spellLabel(picked, known))
    onType('')
    setActive(NONE)
    setOpen(false)
  }

  function move(by: number) {
    const from = active === NONE && by < 0 ? 0 : active
    setActive(showing ? (from + by + options.length) % options.length : 0)
    setOpen(true)
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.isComposing) return
    if (e.key === 'ArrowDown') move(1)
    else if (e.key === 'ArrowUp') move(-1)
    else if (e.key === 'Escape' && showing) setOpen(false)
    else if (e.key === 'Enter') {
      if (showing && active !== NONE) pick(options[active])
      else if (text) pick(text)
      else setOpen(false)
    } else return
    e.preventDefault()
  }

  return (
    <fieldset>
      <legend>Label</legend>
      {label && (
        <button type="button" class="picked" aria-label={`Remove ${label}`} onClick={() => onChange('')}>
          {label}
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3 3 17" /></svg>
        </button>
      )}
      {!label && (
        <div class="search">
          <input
            role="combobox"
            aria-label="Add a label"
            aria-expanded={showing}
            aria-controls="label-options"
            aria-autocomplete="list"
            aria-activedescendant={showing && active !== NONE ? `label-${active}` : undefined}
            placeholder="Add a label"
            autocomplete="off"
            autocapitalize="sentences"
            enterkeyhint="done"
            maxLength={LIMITS.label}
            value={typed}
            onInput={(e) => type(e.currentTarget.value)}
            onFocus={(e) => {
              // Leave room for the list above a phone's keyboard.
              e.currentTarget.scrollIntoView({ block: 'start' })
              setOpen(true)
            }}
            onClick={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
          />
          {showing && (
            // Pressing an option must not take focus from the box, or the list closes before the click.
            <ul id="label-options" role="listbox" aria-label="Labels" onMouseDown={(e) => e.preventDefault()}>
              {options.map((option, i) => (
                <li
                  key={option.toLowerCase()}
                  id={`label-${i}`}
                  role="option"
                  aria-selected={i === active}
                  ref={i === active ? (row) => row?.scrollIntoView({ block: 'nearest' }) : undefined}
                  onPointerMove={(e) => e.pointerType === 'mouse' && setActive(i)}
                  onClick={() => pick(option)}
                >
                  {isNew && i === found.length ? `Add "${option}"` : option}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </fieldset>
  )
}
