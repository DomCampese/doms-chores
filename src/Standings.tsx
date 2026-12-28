import { winners, type Board } from '../shared/chores'
import { describeWeekEnd } from './describe'
import { Crown } from './WeekResults'

const pointsOf = (board: Board, personId: number) =>
  board.done.filter((c) => c.personId === personId).reduce((sum, { points }) => sum + points, 0)

/** One bar for the race and the goal: each block is a person's points. Whoever leads comes first. */
export function Standings({ board, onShowRules }: { board: Board; onShowRules(): void }) {
  const { goal, people } = board
  const champions = winners(board.lastWeek.scores)
  const blocks = people
    .map((person, i) => ({ ...person, look: `person-${i}`, points: pointsOf(board, person.id) }))
    .sort((a, b) => b.points - a.points)
  const left = Math.max(0, goal.points - board.done.reduce((sum, { points }) => sum + points, 0))
  return (
    <section class="standings" aria-label="This week">
      <p><strong>{goal.name}</strong> <span>{left ? `${left} points to go` : 'You earned it'}</span></p>
      <ol>
        {blocks.map(({ id, name, points, look }) => (
          <li key={id} class={look} style={{ flexGrow: points }}>
            <span><span class="name">{name}</span>{champions.includes(name) && <Crown label="Won last week" />}</span>
            <b>{points}</b>
          </li>
        ))}
        {left > 0 && <li class="left" aria-hidden="true" style={{ flexGrow: left }} />}
      </ol>
      <p class="week-end"><span>{describeWeekEnd(board.today)}</span> <button type="button" class="link" onClick={onShowRules}>How it works</button></p>
    </section>
  )
}
