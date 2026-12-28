import { LIMITS, MAX_PEOPLE, type Board, type Person } from '../shared/chores'
import * as api from './api'
import { useSubmit } from './useSubmit'
import './Note.css'
import './entry.css'
import './people.css'
import './PersonPicker.css'

interface Props {
  people: Person[]
  onPick(id: number): void
  onChanged(board: Board): void
}

export function PersonPicker({ people, onPick, onChanged }: Props) {
  return (
    <main class="entry">
      <div class="picker">
        <h1>Who are you?</h1>
        <p>This device remembers, so you only pick once.</p>
        {people.length > 0 && (
          <ul>
            {people.map(({ id, name }, i) => (
              <li key={id}><button type="button" class={`note person-${i}`} onClick={() => onPick(id)}>{name}</button></li>
            ))}
          </ul>
        )}
        {people.length < MAX_PEOPLE && (
          <AddPerson
            label={people.length ? 'Not here? Add your name' : 'Your name'}
            onAdded={(board, name) => {
              onChanged(board)
              const added = board.people.find((person) => person.name.toLowerCase() === name.toLowerCase())
              if (added) onPick(added.id)
            }}
          />
        )}
      </div>
    </main>
  )
}

interface AddProps {
  label: string
  onAdded(board: Board, name: string): void
}

export function AddPerson({ label, onAdded }: AddProps) {
  const { busy, error, run } = useSubmit()

  function submit(e: SubmitEvent) {
    e.preventDefault()
    const form = e.currentTarget as HTMLFormElement
    const name = String(new FormData(form).get('name')).replace(/\s+/g, ' ').trim()
    void run(async () => {
      const board = await api.addPerson(name)
      form.reset()
      onAdded(board, name)
    })
  }

  return (
    <form class="add-person" onSubmit={submit}>
      <label>
        {label}
        <input name="name" required maxLength={LIMITS.name} autocomplete="off" />
      </label>
      <button type="submit" disabled={busy}>Add</button>
      {error && <p class="error" role="alert">{error}</p>}
    </form>
  )
}
