import { expect, it } from 'vitest'
import { InvalidInput, idsToPin, inOrder, readChore, winners, worth } from '../shared/chores'
import { houseDate, weekStart } from '../shared/dates'
import { countFitting, countLabels, filterBoard } from '../shared/labels'
import { describeWeekEnd } from '../src/describe'

const chore = { points: 10, label: null, dueDate: '2027-01-04', claimedDate: null }

it('adds two points for each day a chore waits', () => {
  expect(worth(chore, '2027-01-04')).toBe(10)
  expect(worth(chore, '2027-01-07')).toBe(16)
})

it('stops adding points once a chore is claimed', () => {
  expect(worth({ ...chore, claimedDate: '2027-01-05' }, '2027-01-20')).toBe(12)
})

it('starts the week on Monday', () => {
  expect(weekStart('2027-01-04')).toBe('2027-01-04')
  expect(weekStart('2027-01-10')).toBe('2027-01-04')
})

it('puts pinned chores first and orders the rest by points', () => {
  const make = (id: string, points: number, position: number | null) =>
    ({ ...chore, id, title: id, points, position, claimedBy: null })
  const chores = [make('low', 5, null), make('second', 50, 1), make('high', 20, null), make('first', 1, 0)]
  expect(inOrder(chores, '2027-01-04').map(({ id }) => id)).toEqual(['first', 'second', 'high', 'low'])
})

it('pins only what an order needs, and nothing once it matches the points', () => {
  const make = (id: string, points: number) => ({ ...chore, id, title: id, points, position: null, claimedBy: null })
  const a = make('a', 30), b = make('b', 20), c = make('c', 10), d = make('d', 10)
  const pin = (...order: (typeof a)[]) => idsToPin(order, [a, b, c, d].filter((one) => order.includes(one)), '2027-01-04')
  expect(pin(c, a, b, d)).toEqual(['c'])
  expect(pin(a, c, b, d)).toEqual(['a', 'c'])
  expect(pin(b, c, a)).toEqual(['b', 'c'])
  expect(pin(a, b, c, d)).toEqual([])
  expect(pin(a, b, d, c)).toEqual(['a', 'b', 'd'])
  expect(pin(a)).toEqual([])
})

it('says when the week ends', () => {
  expect(describeWeekEnd('2027-01-04')).toBe('6 days left')
  expect(describeWeekEnd('2027-01-09')).toBe('1 day left')
  expect(describeWeekEnd('2027-01-10')).toBe('Last day')
})

it('changes the date at midnight in New York, in winter and summer', () => {
  expect(houseDate(new Date('2027-01-11T04:59:00Z'))).toBe('2027-01-10')
  expect(houseDate(new Date('2027-01-11T05:00:00Z'))).toBe('2027-01-11')
  expect(houseDate(new Date('2027-07-11T04:00:00Z'))).toBe('2027-07-11')
})

it('names everyone who ties for the win', () => {
  const score = (name: string, points: number) => ({ name, points, chores: 1 })
  expect(winners([score('Dom', 30), score('Sam', 30), score('Alex', 10)])).toEqual(['Dom', 'Sam'])
  expect(winners([])).toEqual([])
})

it('tidies the title of a chore', () => {
  const input = { title: ' Take  out trash ', points: 10 }
  expect(readChore(input)).toEqual({ title: 'Take out trash', points: 10, label: null })
})

it('refuses chores that are not valid', () => {
  const valid = { title: 'Dishes', points: 10 }
  const changes = [
    { title: ' ' },
    { title: 'x'.repeat(51) },
    { points: 0 },
    { points: 1.5 },
    { points: '10' },
  ]
  for (const change of changes) expect(() => readChore({ ...valid, ...change })).toThrow(InvalidInput)
})

it('counts and filters labels in any spelling', () => {
  const make = (id: string, label: string | null) => ({ ...chore, id, title: id, label, position: null, claimedBy: null })
  const done = [{ id: 1, title: 'Mop', label: 'kitchen', personId: 1, points: 5, doneDate: '2027-01-04' }]
  const board = {
    features: { labels: true, streaks: true },
    today: '2027-01-04',
    people: [],
    goal: { name: 'Takeout', points: 300 },
    chores: [make('a', 'Yard'), make('b', 'Kitchen'), make('c', null)],
    labels: [],
    done,
    lastWeek: { weekStart: '2026-12-28', goal: { name: 'Takeout', points: 300 }, scores: [] },
    suggestions: [],
  }
  expect(countLabels(board)).toEqual([{ label: 'Kitchen', count: 2 }, { label: 'Yard', count: 1 }])
  const kitchen = filterBoard(board, 'KITCHEN')
  expect(kitchen.chores.map(({ id }) => id)).toEqual(['b'])
  expect(kitchen.done).toEqual(done)
  expect(filterBoard(board, '')).toBe(board)
})

it('fits labels side by side, and leaves room for More only when it is needed', () => {
  const widths = [100, 80, 60]
  expect(countFitting(widths, 260, 10, 50)).toBe(3)
  expect(countFitting(widths, 259, 10, 50)).toBe(2)
  expect(countFitting(widths, 249, 10, 50)).toBe(1)
  expect(countFitting(widths, 40, 10, 50)).toBe(0)
  expect(countFitting([], 0, 10, 50)).toBe(0)
})
