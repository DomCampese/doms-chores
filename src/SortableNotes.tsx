import type { ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import Sortable from 'sortablejs'
import './Note.css'
import './SortableNotes.css'

const HOLD_MS = 250
const ANIMATION_MS = 150

interface Props {
  /** The order is shared, so it cannot change while some notes are hidden. */
  locked: boolean
  onDragging(dragging: boolean): void
  onMove(from: number, to: number): void
  children: ComponentChildren
}

/** Notes that can be dragged into another order. A touch has to hold first, so a swipe still scrolls. */
export function SortableNotes({ locked, onDragging, onMove, children }: Props) {
  const list = useRef<HTMLUListElement>(null)
  const sortable = useRef<Sortable>(null)
  const latest = useRef({ onDragging, onMove })
  latest.current = { onDragging, onMove }

  useEffect(() => {
    sortable.current = Sortable.create(list.current!, {
      animation: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ANIMATION_MS,
      delay: HOLD_MS,
      delayOnTouchOnly: true,
      touchStartThreshold: 5,
      // The browser's own drag does not work the same on every phone.
      forceFallback: true,
      fallbackTolerance: 5,
      ghostClass: 'gap',
      onStart: () => latest.current.onDragging(true),
      onEnd: ({ item, from, oldIndex, newIndex }) => {
        latest.current.onDragging(false)
        if (oldIndex === undefined || newIndex === undefined || oldIndex === newIndex) return
        // Preact has to find the notes where it left them. It moves them itself after onMove.
        item.remove()
        from.insertBefore(item, from.children[oldIndex] ?? null)
        latest.current.onMove(oldIndex, newIndex)
      },
    })
    return () => sortable.current?.destroy()
  }, [])

  useEffect(() => sortable.current?.option('disabled', locked), [locked])

  return <ul ref={list} class="notes sortable">{children}</ul>
}
