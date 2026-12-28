import { addDays, daysBetween, isDate, onOrAfter } from './dates'

export interface Person {
  id: number
  name: string
}

export interface Goal {
  name: string
  points: number
}

/** At most one of these is set. With neither, the chore happens once. */
export interface Repeat {
  everyDays: number | null
  /** 0 is Sunday. */
  weekday: number | null
}

export interface ChoreInput extends Repeat {
  title: string
  points: number
  dueDate: string
}

export interface Chore extends ChoreInput {
  id: string
  claimedBy: number | null
  claimedDate: string | null
}

export interface Completion {
  id: number
  title: string
  personId: number
  points: number
  doneDate: string
}

export interface Score {
  name: string
  points: number
  chores: number
}

export interface Board {
  today: string
  people: Person[]
  goal: Goal
  chores: Chore[]
  /** Finished this week, latest first. */
  done: Completion[]
  lastWeek: { weekStart: string; goal: Goal; scores: Score[] }
}

export interface Idea {
  id: number
  name: string
  text: string
  sentDate: string
}

export const LIMITS = { name: 12, title: 50, goal: 30, idea: 1000 }
export const MAX_PEOPLE = 6
export const MAX_CHORE_POINTS = 100
export const MAX_GOAL_POINTS = 5000
export const MAX_EVERY_DAYS = 365
export const POINTS_PER_DAY_WAITED = 2

/** Claiming a chore stops the count, so holding on to it earns nothing. */
export const daysWaited = (chore: Pick<Chore, 'dueDate' | 'claimedDate'>, today: string) =>
  Math.max(0, daysBetween(chore.dueDate, chore.claimedDate ?? today))

export const worth = (chore: Pick<Chore, 'points' | 'dueDate' | 'claimedDate'>, today: string) =>
  chore.points + daysWaited(chore, today) * POINTS_PER_DAY_WAITED

/** Counted from the day it was done, so a late chore does not come back at once. */
export function nextDue({ everyDays, weekday }: Repeat, doneDate: string) {
  if (everyDays !== null) return addDays(doneDate, everyDays)
  if (weekday !== null) return onOrAfter(addDays(doneDate, 1), weekday)
  return null
}

/** Everyone with the most points. Empty when nobody scored. */
export function winners(scores: Score[]) {
  const best = Math.max(0, ...scores.map(({ points }) => points))
  return best === 0 ? [] : scores.filter(({ points }) => points === best).map(({ name }) => name)
}

export class InvalidInput extends Error {}

type Fields = Record<string, unknown>

export function asFields(input: unknown): Fields {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new InvalidInput('Expected an object.')
  }
  return input as Fields
}

const oneLine = (text: string) => text.replace(/\s+/g, ' ')

function readText(raw: unknown, label: string, maxLength: number, clean = oneLine) {
  if (typeof raw !== 'string') throw new InvalidInput(`${label} must be text.`)
  const value = clean(raw).trim()
  if (!value) throw new InvalidInput(`${label} is missing.`)
  if (value.length > maxLength) throw new InvalidInput(`${label} is longer than ${maxLength} characters.`)
  return value
}

export const isWhole = (raw: unknown, min: number, max: number): raw is number =>
  typeof raw === 'number' && Number.isInteger(raw) && raw >= min && raw <= max

function readWhole(raw: unknown, label: string, min: number, max: number) {
  if (!isWhole(raw, min, max)) {
    throw new InvalidInput(`${label} must be a whole number from ${min} to ${max}.`)
  }
  return raw
}

export const readName = (input: Fields) => readText(input.name, 'The name', LIMITS.name)

const keepLines = (text: string) => text

export const readIdea = (input: Fields) => readText(input.text, 'The idea', LIMITS.idea, keepLines)

export const readPersonId = (input: Fields) =>
  readWhole(input.personId, 'The person', 1, Number.MAX_SAFE_INTEGER)

export const readGoal = (input: Fields): Goal => ({
  name: readText(input.name, 'The reward', LIMITS.goal),
  points: readWhole(input.points, 'The points', 1, MAX_GOAL_POINTS),
})

export function readChore(input: Fields): ChoreInput {
  const everyDays = input.everyDays ?? null
  const weekday = input.weekday ?? null
  if (everyDays !== null && weekday !== null) throw new InvalidInput('Pick one way to repeat.')
  if (!isDate(input.dueDate)) throw new InvalidInput('Pick a day.')
  const repeat = {
    everyDays: everyDays === null ? null : readWhole(everyDays, 'The number of days', 1, MAX_EVERY_DAYS),
    weekday: weekday === null ? null : readWhole(weekday, 'The day of the week', 0, 6),
  }
  return {
    ...repeat,
    title: readText(input.title, 'The chore', LIMITS.title),
    points: readWhole(input.points, 'The points', 1, MAX_CHORE_POINTS),
    dueDate: repeat.weekday === null ? input.dueDate : onOrAfter(input.dueDate, repeat.weekday),
  }
}
