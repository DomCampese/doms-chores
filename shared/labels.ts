import type { Board } from './chores'

export interface LabelCount {
  label: string
  count: number
}

export const isLabeled = (label: string) => (item: { label: string | null }) =>
  item.label?.toLowerCase() === label.toLowerCase()

/** The labels in the three columns, the most used first. */
export function countLabels({ chores, done }: Pick<Board, 'chores' | 'done'>): LabelCount[] {
  const counts = new Map<string, LabelCount>()
  for (const { label } of [...chores, ...done]) {
    if (!label) continue
    const key = label.toLowerCase()
    counts.set(key, { label: counts.get(key)?.label ?? label, count: (counts.get(key)?.count ?? 0) + 1 })
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

export function filterBoard(board: Board, label: string): Board {
  if (!label) return board
  const matches = isLabeled(label)
  return {
    ...board,
    chores: board.chores.filter(matches),
    done: board.done.filter(matches),
    suggestions: board.suggestions.filter(matches),
  }
}

/** How many items fit side by side, from the first. Unless all do, `more` needs room too. */
export function countFitting(widths: number[], room: number, gap: number, more: number) {
  const fits = (count: number, extra: number) =>
    widths.slice(0, count).reduce((sum, width) => sum + width + gap, -gap) + extra <= room
  if (fits(widths.length, 0)) return widths.length
  let count = 0
  while (fits(count + 1, gap + more)) count++
  return count
}
