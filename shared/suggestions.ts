import { addDays, daysBetween, weekStart } from './dates'

export interface Suggestion {
  title: string
  points: number
  label: string | null
  lastDone: string
  /** The usual number of days between times. Null until it has been done on two days. */
  everyDays: number | null
}

/** One time a chore was finished. The points leave out what it gained by waiting. */
export interface PastChore {
  title: string
  points: number
  label: string | null
  doneDate: string
}

export interface Skip {
  title: string
  skippedDate: string
}

export const HISTORY_DAYS = 182
const MAX_SUGGESTIONS = 5
/** A guess for a chore done once. */
const FIRST_GUESS_DAYS = 7
/** Only recent gaps count, so a suggestion follows a change of habit. */
const RECENT_GAPS = 6
const MAX_SKIPS = 3

const keyOf = (title: string) => title.toLowerCase()

function groupByTitle(history: PastChore[]) {
  const groups = new Map<string, PastChore[]>()
  for (const past of history) {
    const key = keyOf(past.title)
    groups.set(key, [...(groups.get(key) ?? []), past])
  }
  return groups
}

function median(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b)
  const middle = sorted.length / 2
  return Math.round((sorted[Math.ceil(middle) - 1] + sorted[Math.floor(middle)]) / 2)
}

function usualGap(days: string[]) {
  const gaps = days.slice(1).map((day, i) => daysBetween(days[i], day))
  return gaps.length ? median(gaps.slice(-RECENT_GAPS)) : null
}

/**
 * Chores the house will probably need this week, the most overdue first. `history` is oldest first.
 * A chore that is skipped as often as it was done, or three times, stops until it is done again.
 */
export function suggest(history: PastChore[], skips: Skip[], onBoard: string[], today: string): Suggestion[] {
  const week = weekStart(today)
  const taken = new Set(onBoard.map(keyOf))
  return [...groupByTitle(history)]
    .flatMap(([key, times]) => {
      const days = [...new Set(times.map(({ doneDate }) => doneDate))]
      const { title, points, label, doneDate: lastDone } = times.at(-1)!
      const everyDays = usualGap(days)
      const gap = everyDays ?? FIRST_GUESS_DAYS
      const waited = daysBetween(lastDone, today)
      const skipped = skips.filter((skip) => keyOf(skip.title) === key && skip.skippedDate >= lastDone)
      const isWanted =
        !taken.has(key) &&
        skipped.length < Math.min(days.length, MAX_SKIPS) &&
        !skipped.some(({ skippedDate }) => skippedDate >= week)
      // Due by Sunday, but not straight after it was done.
      const isDue = addDays(lastDone, gap) <= addDays(week, 6) && waited >= gap / 2
      return isWanted && isDue ? [{ title, points, label, lastDone, everyDays, overdue: waited / gap }] : []
    })
    .sort((a, b) => b.overdue - a.overdue)
    .slice(0, MAX_SUGGESTIONS)
    .map(({ overdue, ...suggestion }) => suggestion)
}
