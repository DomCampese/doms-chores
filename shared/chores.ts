import { daysBetween } from './dates'
import type { Suggestion } from './suggestions'

export interface Person {
  id: number
  name: string
  /** Days in a row with a finished chore, up to today or yesterday. */
  streak: number
}

export interface Goal {
  name: string
  points: number
}

export interface ChoreInput {
  title: string
  points: number
  /** Only for the people reading the board. It changes no points and no order. */
  label: string | null
}

export interface Chore extends ChoreInput {
  id: string
  dueDate: string
  claimedBy: number | null
  claimedDate: string | null
  /** The place among the pinned chores, or null if it is not pinned. */
  position: number | null
}

export interface Completion {
  id: number
  title: string
  label: string | null
  personId: number
  points: number
  doneDate: string
}

export interface Score {
  name: string
  points: number
  chores: number
}

/** What a house can have turned off. */
export interface Features {
  labels: boolean
  streaks: boolean
}

export interface Board {
  features: Features
  today: string
  people: Person[]
  goal: Goal
  chores: Chore[]
  /** Labels to pick from, the most used first. */
  labels: string[]
  /** Finished this week, latest first. */
  done: Completion[]
  lastWeek: { weekStart: string; goal: Goal; scores: Score[] }
  suggestions: Suggestion[]
}

export interface Idea {
  id: number
  name: string
  text: string
  sentDate: string
}

export const LIMITS = { name: 12, title: 50, label: 16, goal: 30, idea: 1000 }
export const MAX_PEOPLE = 6
export const MAX_CHORE_POINTS = 100
export const MAX_GOAL_POINTS = 5000
export const POINTS_PER_DAY_WAITED = 2

/** Claiming a chore stops the count, so holding on to it earns nothing. */
export const daysWaited = (chore: Pick<Chore, 'dueDate' | 'claimedDate'>, today: string) =>
  Math.max(0, daysBetween(chore.dueDate, chore.claimedDate ?? today))

export const worth = (chore: Pick<Chore, 'points' | 'dueDate' | 'claimedDate'>, today: string) =>
  chore.points + daysWaited(chore, today) * POINTS_PER_DAY_WAITED

/** Pinned chores in their own order, then the rest, worth the most first. */
export const inOrder = (chores: Chore[], today: string) =>
  chores.toSorted((a, b) => {
    if (a.position !== null && b.position !== null) return a.position - b.position
    if (a.position !== null) return -1
    if (b.position !== null) return 1
    return worth(b, today) - worth(a, today)
  })

/** The fewest chores to pin, from the top, for `wanted` to hold. `chores` is in the board's order. */
export function idsToPin(wanted: Chore[], chores: Chore[], today: string) {
  const ids = wanted.map(({ id }) => id)
  const byPoints = inOrder(chores.map((chore) => ({ ...chore, position: null })), today).map(({ id }) => id)
  const holds = (count: number) => {
    const rest = byPoints.filter((id) => !ids.slice(0, count).includes(id))
    return rest.every((id, i) => id === ids[count + i])
  }
  let count = 0
  while (!holds(count)) count++
  return ids.slice(0, count)
}

/** Everyone with the most points. Empty when nobody scored. */
export function winners(scores: Score[]) {
  const best = Math.max(0, ...scores.map(({ points }) => points))
  return best === 0 ? [] : scores.filter(({ points }) => points === best).map(({ name }) => name)
}

export class InvalidInput extends Error {}

type Fields = Record<string, unknown>

export function readPinned({ ids }: Fields) {
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string')) {
    throw new InvalidInput('The pinned chores must be a list.')
  }
  return ids
}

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

function readWhole(raw: unknown, label: string, min: number, max: number) {
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < min || raw > max) {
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

export const readTitle = (input: Fields) => readText(input.title, 'The chore', LIMITS.title)

/** Null when it is left empty. */
const readLabel = ({ label }: Fields) =>
  label == null || (typeof label === 'string' && !label.trim()) ? null : readText(label, 'The label', LIMITS.label)

export const readChore = (input: Fields): ChoreInput => ({
  title: readTitle(input),
  points: readWhole(input.points, 'The points', 1, MAX_CHORE_POINTS),
  label: readLabel(input),
})
