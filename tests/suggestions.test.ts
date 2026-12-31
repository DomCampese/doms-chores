import { expect, it } from 'vitest'
import { suggest } from '../shared/suggestions'

const MONDAY = '2027-02-01'

const did = (title: string, ...days: string[]) => days.map((doneDate) => ({ title, points: 10, label: null, doneDate }))

function titles(history: ReturnType<typeof did>, today = MONDAY, skips: string[] = [], onBoard: string[] = []) {
  const sorted = history.toSorted((a, b) => (a.doneDate < b.doneDate ? -1 : 1))
  const skipped = skips.map((skippedDate) => ({ title: 'trash', skippedDate }))
  return suggest(sorted, skipped, onBoard, today).map(({ title }) => title)
}

it('suggests a chore done once after about a week', () => {
  expect(titles(did('Trash', '2027-01-27'))).toEqual(['Trash'])
  expect(titles(did('Trash', '2027-01-31'))).toEqual([])
})

it('learns how often a chore is done and follows a change', () => {
  const monthly = did('Fridge', '2026-11-20', '2026-12-20', '2027-01-20')
  expect(titles(monthly)).toEqual([])
  expect(titles(monthly, '2027-02-15')).toEqual(['Fridge'])
  const [first] = suggest(
    did('Dishes', '2026-12-01', '2026-12-11', '2026-12-21', '2027-01-20', '2027-01-22', '2027-01-24', '2027-01-26', '2027-01-28', '2027-01-30'),
    [], [], MONDAY,
  )
  expect(first).toEqual({ title: 'Dishes', points: 10, label: null, lastDone: '2027-01-30', everyDays: 2 })
})

it('does not suggest a chore on the day it was done, or one that is on the board', () => {
  const daily = did('Dishes', '2027-01-30', '2027-01-31', MONDAY)
  expect(titles(daily)).toEqual([])
  expect(titles(daily, '2027-02-02')).toEqual(['Dishes'])
  expect(titles(daily, '2027-02-02', [], ['dishes'])).toEqual([])
})

it('treats names that differ only in capitals as one chore, and counts a day once', () => {
  const [only, ...rest] = suggest([...did('trash', '2027-01-18'), ...did('Trash', '2027-01-25', '2027-01-25')], [], [], MONDAY)
  expect(only).toMatchObject({ title: 'Trash', everyDays: 7 })
  expect(rest).toEqual([])
})

it('hides a skipped chore for the week, then for good, until it is done again', () => {
  const twice = did('Trash', '2027-01-04', '2027-01-11')
  expect(titles(twice, MONDAY, [MONDAY])).toEqual([])
  expect(titles(twice, '2027-02-08', [MONDAY])).toEqual(['Trash'])
  expect(titles(twice, '2027-02-15', [MONDAY, '2027-02-08'])).toEqual([])
  expect(titles([...twice, ...did('Trash', '2027-02-10')], '2027-03-08', [MONDAY, '2027-02-08'])).toEqual(['Trash'])
  expect(titles(did('Trash', '2027-01-11'), '2027-02-08', [MONDAY])).toEqual([])
})

it('puts the most overdue first and stops at five', () => {
  const many = ['A', 'B', 'C', 'D', 'E', 'F'].flatMap((title, i) => did(title, `2027-01-${10 + i}`))
  expect(titles(many)).toEqual(['A', 'B', 'C', 'D', 'E'])
})
