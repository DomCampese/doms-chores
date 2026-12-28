import { winners, type Board } from '../shared/chores'
import { Confetti } from './Confetti'
import { joinNames } from './describe'
import { Dialog } from './Dialog'
import './WeekResults.css'

export const Crown = ({ label }: { label?: string }) => (
  <svg class="crown" viewBox="0 0 20 16" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' })}>
    <path d="M1 3l5 4 4-7 4 7 5-4-2 12H3z" />
  </svg>
)

export function WeekResults({ lastWeek, onClose }: { lastWeek: Board['lastWeek']; onClose(): void }) {
  const { goal, scores } = lastWeek
  const champions = winners(scores)
  const total = scores.reduce((sum, { points }) => sum + points, 0)
  return (
    <Dialog class="results" title={`${joinNames(champions)} ${champions.length > 1 ? 'tie' : 'wins'} the week`} onClose={onClose}>
      <Confetti />
      <Crown />
      <ol>
        {scores.map(({ name, points, chores }) => (
          <li key={name}>
            <span>{name}</span>
            <small>{chores === 1 ? '1 chore' : `${chores} chores`}</small>
            <b>{points}</b>
          </li>
        ))}
      </ol>
      <p>
        {total >= goal.points
          ? <><strong>You earned it: {goal.name}.</strong> {total} points together, and the goal was {goal.points}.</>
          : <><strong>No {goal.name} this time.</strong> {total} points together, and the goal was {goal.points}.</>}
      </p>
      <form method="dialog"><button type="submit" class="dark" autofocus>Start the new week</button></form>
    </Dialog>
  )
}
