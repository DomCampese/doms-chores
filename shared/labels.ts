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
