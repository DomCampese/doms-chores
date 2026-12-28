import { POINTS_PER_DAY_WAITED, type Goal } from '../shared/chores'
import { Dialog } from './Dialog'

export function Rules({ goal, onClose }: { goal: Goal; onClose(): void }) {
  return (
    <Dialog class="rules" title="How it works" onClose={onClose}>
      <ol>
        <li>
          <h3>Claim it, do it, tap Done</h3>
          <p>Claiming tells everyone you have it. If you can't get to it, put it back.</p>
        </li>
        <li>
          <h3>Old chores are worth more</h3>
          <p>A chore gains {POINTS_PER_DAY_WAITED} points for each day it waits. It stops gaining once someone claims it.</p>
        </li>
        <li>
          <h3>We share one goal</h3>
          <p>Everyone's points add up. This week, {goal.points} points earns us: {goal.name}.</p>
        </li>
        <li>
          <h3>The week ends Sunday night</h3>
          <p>Points go back to zero at midnight. Whoever has the most wears the crown for the next week. Unfinished chores stay on the board.</p>
        </li>
        <li>
          <h3>Some chores come back</h3>
          <p>A chore set to every 3 days comes back 3 days after someone does it. A weekly chore comes back on its day.</p>
        </li>
        <li>
          <h3>Anyone can change the board</h3>
          <p>Add a chore when you notice one. Tap a chore to edit it. Tapped Done by mistake? Undo it before the week ends.</p>
        </li>
        <li>
          <h3>Got an idea? Tap the light bulb</h3>
          <p>Send anything that would make this better. Everyone can see the list.</p>
        </li>
      </ol>
      <form method="dialog"><button type="submit" class="dark">Got it</button></form>
    </Dialog>
  )
}
