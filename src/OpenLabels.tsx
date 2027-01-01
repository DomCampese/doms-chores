import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { countFitting, isLabeled, type LabelCount } from '../shared/labels'
import { filterPath } from './filtering'
import { LabelFilter } from './LabelFilter'
import { ShareButton } from './ShareButton'
import './OpenLabels.css'

const GAP = 8

interface Props {
  /** The most used first. */
  labels: LabelCount[]
  /** The label the board is filtered by, or empty. */
  active: string
  onChange(label: string): void
}

/** The labels as buttons, for screens with room. Those that do not fit are behind More. */
export function OpenLabels({ labels, active, onChange }: Props) {
  const row = useRef<HTMLDivElement>(null)
  const [count, setCount] = useState(labels.length)
  const isActive = isLabeled(active)
  // The one in use always shows, even if it came from More or a link and is on no chore.
  const ranked = [
    ...(active ? [labels.find(isActive) ?? { label: active, count: 0 }] : []),
    ...labels.filter((label) => !isActive(label)),
  ]
  const key = ranked.map(({ label }) => label).join('\n')

  useLayoutEffect(() => {
    const element = row.current!
    const buttons = new Map([...element.querySelectorAll<HTMLElement>('[data-label]')].map((button) => [button.dataset.label, button]))
    const more = element.querySelector<HTMLElement>('.label-filter')!
    const measure = () => {
      const widths = key.split('\n').map((label) => buttons.get(label)!.offsetWidth)
      setCount(countFitting(widths, element.clientWidth, GAP, more.offsetWidth))
    }
    measure()
    // The buttons change width when the font arrives.
    const observer = new ResizeObserver(measure)
    for (const part of [element, ...buttons.values()]) observer.observe(part)
    return () => observer.disconnect()
  }, [key])

  const shown = new Set(ranked.slice(0, count))
  // In a fixed order, so a label keeps its place when the counts change.
  const inOrder = ranked.toSorted((a, b) => a.label.localeCompare(b.label))
  return (
    <div class="open-labels" role="group" aria-label="Filter by label">
      <div ref={row} class="label-row">
        {inOrder.map((item) => (
          <button
            key={item.label.toLowerCase()}
            type="button"
            data-label={item.label}
            class={shown.has(item) ? undefined : 'no-room'}
            aria-pressed={isActive(item)}
            onClick={() => onChange(isActive(item) ? '' : item.label)}
          >
            {item.label}
          </button>
        ))}
        <div class={count < ranked.length ? undefined : 'no-room'}>
          <LabelFilter name="More" labels={labels} onPick={onChange} />
        </div>
      </div>
      <ShareButton class={active ? 'link' : 'link unused'} title={`${active} chores`} path={filterPath(active)} />
    </div>
  )
}
