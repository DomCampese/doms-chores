import { daysWaited, type Chore, type Repeat } from '../shared/chores'
import { addDays, daysBetween, formatDate, weekStart } from '../shared/dates'

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const days = (count: number) => (count === 1 ? '1 day' : `${count} days`)

export function describeWait(chore: Chore, today: string) {
  const waited = daysWaited(chore, today)
  return waited ? `Waiting ${days(waited)}` : 'New today'
}

export function describeRepeat({ everyDays, weekday }: Repeat) {
  if (everyDays !== null) return everyDays === 1 ? 'Every day' : `Every ${everyDays} days`
  if (weekday !== null) return `Every ${WEEKDAYS[weekday]}`
  return 'Once'
}

export function describeDue(date: string, today: string) {
  const away = daysBetween(today, date)
  if (away === 1) return 'Tomorrow'
  return formatDate(date, away < 7 ? { weekday: 'long' } : { month: 'short', day: 'numeric' })
}

export function describeComeback(everyDays: number, today: string) {
  const day = describeDue(addDays(today, everyDays), today)
  return `Do it today and it's back ${day === 'Tomorrow' ? 'tomorrow' : `on ${day}`}.`
}

export function describeWeekEnd(today: string) {
  const away = daysBetween(today, addDays(weekStart(today), 6))
  if (away === 0) return 'Ends tonight'
  if (away === 1) return 'Ends tomorrow night'
  return `Ends Sunday night, ${away} days left`
}

export const joinNames = (names: string[]) => new Intl.ListFormat('en').format(names)
