import { daysWaited, type Chore } from '../shared/chores'
import { addDays, daysBetween, formatDate, weekStart } from '../shared/dates'

const days = (count: number) => (count === 1 ? '1 day' : `${count} days`)

export function describeWait(chore: Chore, today: string) {
  const waited = daysWaited(chore, today)
  return waited ? `Waiting ${days(waited)}` : 'New today'
}

export function describeDue(date: string, today: string) {
  const away = daysBetween(today, date)
  if (away === 1) return 'Tomorrow'
  return formatDate(date, away < 7 ? { weekday: 'long' } : { month: 'short', day: 'numeric' })
}

export function describeWeekEnd(today: string) {
  const left = daysBetween(today, addDays(weekStart(today), 6))
  return left ? `${days(left)} left` : 'Last day'
}

export const joinNames = (names: string[]) => new Intl.ListFormat('en').format(names)
