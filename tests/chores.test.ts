import { expect, it } from 'vitest'
import { InvalidInput, nextDue, readChore, winners, worth } from '../shared/chores'
import { houseDate, onOrAfter, weekStart } from '../shared/dates'
import { describeComeback, describeWeekEnd } from '../src/describe'

const chore = { points: 10, dueDate: '2027-01-04', claimedDate: null }

it('adds two points for each day a chore waits', () => {
  expect(worth(chore, '2027-01-04')).toBe(10)
  expect(worth(chore, '2027-01-07')).toBe(16)
})

it('stops adding points once a chore is claimed', () => {
  expect(worth({ ...chore, claimedDate: '2027-01-05' }, '2027-01-20')).toBe(12)
})

it('finds the next due date from the day a chore was done', () => {
  expect(nextDue({ everyDays: 3, weekday: null }, '2027-01-30')).toBe('2027-02-02')
  // Done on a Monday, so the next Monday is a week away.
  expect(nextDue({ everyDays: null, weekday: 1 }, '2027-01-04')).toBe('2027-01-11')
  expect(nextDue({ everyDays: null, weekday: 1 }, '2027-01-06')).toBe('2027-01-11')
  expect(nextDue({ everyDays: null, weekday: null }, '2027-01-04')).toBeNull()
})

it('starts the week on Monday', () => {
  expect(weekStart('2027-01-04')).toBe('2027-01-04')
  expect(weekStart('2027-01-10')).toBe('2027-01-04')
  expect(onOrAfter('2027-01-10', 1)).toBe('2027-01-11')
})

it('gives an example of when a chore comes back', () => {
  expect(describeComeback(1, '2027-01-04')).toBe("Do it today and it's back tomorrow.")
  expect(describeComeback(3, '2027-01-04')).toBe("Do it today and it's back on Thursday.")
  expect(describeComeback(14, '2027-01-04')).toBe("Do it today and it's back on Jan 18.")
})

it('says when the week ends', () => {
  expect(describeWeekEnd('2027-01-04')).toBe('Ends Sunday night, 6 days left')
  expect(describeWeekEnd('2027-01-09')).toBe('Ends tomorrow night')
  expect(describeWeekEnd('2027-01-10')).toBe('Ends tonight')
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

it('moves a weekly chore to its day of the week', () => {
  const input = { title: ' Take  out trash ', points: 10, weekday: 4, dueDate: '2027-01-04' }
  expect(readChore(input)).toEqual({ title: 'Take out trash', points: 10, everyDays: null, weekday: 4, dueDate: '2027-01-07' })
})

it('refuses chores that are not valid', () => {
  const valid = { title: 'Dishes', points: 10, dueDate: '2027-01-04' }
  const changes = [
    { title: ' ' },
    { title: 'x'.repeat(51) },
    { points: 0 },
    { points: 1.5 },
    { points: '10' },
    { dueDate: '2027-02-30' },
    { everyDays: 0 },
    { weekday: 7 },
    { everyDays: 2, weekday: 1 },
  ]
  for (const change of changes) expect(() => readChore({ ...valid, ...change })).toThrow(InvalidInput)
})
