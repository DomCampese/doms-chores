import { useState } from 'preact/hooks'
import { LIMITS, MAX_GOAL_POINTS, MAX_PEOPLE, type Board, type Person } from '../shared/chores'
import * as api from './api'
import { AddPerson } from './PersonPicker'
import { useSubmit } from './useSubmit'
import './House.css'

interface Props {
  board: Board
  me: Person
  onChanged(board: Board): void
  onSwitchPerson(): void
  onSignOut(): void
}

export function House({ board, me, onChanged, onSwitchPerson, onSignOut }: Props) {
  const { busy, error, run } = useSubmit()
  const [saved, setSaved] = useState(false)
  const [removing, setRemoving] = useState<number | null>(null)

  function saveGoal(e: SubmitEvent) {
    e.preventDefault()
    const fields = new FormData(e.currentTarget as HTMLFormElement)
    void run(async () => {
      onChanged(await api.saveGoal({ name: String(fields.get('name')), points: Number(fields.get('points')) }))
      setSaved(true)
    })
  }

  return (
    <div class="house">
      <form onSubmit={saveGoal} onInput={() => setSaved(false)}>
        <h3>Weekly goal</h3>
        <label>
          Reward
          <input name="name" required maxLength={LIMITS.goal} defaultValue={board.goal.name} autocomplete="off" />
        </label>
        <label class="inline">
          Points to earn it
          <input class="short" name="points" type="number" min={1} max={MAX_GOAL_POINTS} required defaultValue={String(board.goal.points)} />
        </label>
        <button type="submit" class="dark" disabled={busy}>{saved ? 'Saved' : 'Save goal'}</button>
      </form>

      <section>
        <h3>Roommates</h3>
        <ul>
          {board.people.map(({ id, name }) => (
            <li key={id}>
              <span>{name}{id === me.id && ' (you)'}</span>
              {id !== me.id && (removing === id
                ? <button type="button" class="danger" disabled={busy} onClick={() => void run(async () => onChanged(await api.removePerson(id)))}>Yes, remove {name}</button>
                : <button type="button" onClick={() => setRemoving(id)}>Remove</button>)}
            </li>
          ))}
        </ul>
        {board.people.length < MAX_PEOPLE && <AddPerson label="Add a roommate" onAdded={onChanged} />}
      </section>

      {error && <p class="error" role="alert">{error}</p>}
      <div class="actions">
        <button type="button" onClick={onSwitchPerson}>I'm not {me.name}</button>
        <button type="button" onClick={onSignOut}>Sign out</button>
      </div>
    </div>
  )
}
