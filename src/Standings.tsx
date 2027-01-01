import { winners, type Board } from '../shared/chores'
import { describeWeekEnd } from './describe'
import { IdeaButton } from './Ideas'
import { Streak } from './Streak'
import { Crown } from './WeekResults'
import './people.css'
import './Standings.css'

const pointsOf = (board: Board, personId: number) =>
  board.done.filter((c) => c.personId === personId).reduce((sum, { points }) => sum + points, 0)

const didToday = (board: Board, personId: number) =>
  board.done.some((c) => c.personId === personId && c.doneDate === board.today)

/** One bar for the race and the goal: each block is a person's points. Whoever leads comes first. */
export function Standings({ board, onShowIdeas }: { board: Board; onShowIdeas(): void }) {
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
        {blocks.map(({ id, name, points, streak, look }) => (
          <li key={id} class={look} style={{ flexGrow: points }}>
            <span><span class="name">{name}</span>{champions.includes(name) && <Crown label="Won last week" />}</span>
            <b>{points}</b>
            {board.features.streaks && streak > 0 && <Streak days={streak} lit={didToday(board, id)} />}
          </li>
        ))}
        {left > 0 && <li class="left" aria-hidden="true" style={{ flexGrow: left }} />}
      </ol>
      <p class="week-end">{describeWeekEnd(board.today)} <IdeaButton onClick={onShowIdeas} /></p>
    </section>
  )
}
