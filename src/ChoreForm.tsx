import { useState } from 'preact/hooks'
import { LIMITS, MAX_CHORE_POINTS, type Chore, type ChoreInput } from '../shared/chores'
import { useSubmit } from './useSubmit'

const POINT_CHOICES = [5, 10, 15, 20, 25]

interface Props {
  chore?: Chore
  onSave(chore: ChoreInput): Promise<void>
  onDelete(): Promise<void>
}

export function ChoreForm({ chore, onSave, onDelete }: Props) {
  const [title, setTitle] = useState(chore?.title ?? '')
  const [points, setPoints] = useState(chore?.points ?? 10)
  const [confirming, setConfirming] = useState(false)
  const { busy, error, run } = useSubmit()

  function submit(e: SubmitEvent) {
    e.preventDefault()
    void run(() => onSave({ title, points }))
  }

  return (
    <form onSubmit={submit}>
      <label>
        Chore
        <input value={title} onInput={(e) => setTitle(e.currentTarget.value)} required maxLength={LIMITS.title} autocomplete="off" />
      </label>

      <fieldset>
        <legend>Points</legend>
        {POINT_CHOICES.map((choice) => (
          <button key={choice} type="button" aria-pressed={points === choice} onClick={() => setPoints(choice)}>{choice}</button>
        ))}
        <input
          class="short"
          type="number"
          aria-label="Points"
          min={1}
          max={MAX_CHORE_POINTS}
          required
          value={points}
          onInput={(e) => setPoints(e.currentTarget.valueAsNumber)}
        />
      </fieldset>

      {error && <p class="error" role="alert">{error}</p>}
      <div class="actions">
        <button type="submit" class="dark" disabled={busy}>{chore ? 'Save' : 'Add chore'}</button>
        {chore && (confirming
          ? <button type="button" class="danger" disabled={busy} onClick={() => void run(onDelete)}>Yes, delete it</button>
          : <button type="button" onClick={() => setConfirming(true)}>Delete</button>)}
      </div>
    </form>
  )
}
