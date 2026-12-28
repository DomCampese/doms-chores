import { useEffect, useState } from 'preact/hooks'
import { LIMITS, type Idea } from '../shared/chores'
import { formatDate } from '../shared/dates'
import * as api from './api'
import { Dialog } from './Dialog'
import { useSubmit } from './useSubmit'
import './Ideas.css'

export const IdeaButton = ({ onClick }: { onClick(): void }) => (
  <button type="button" class="link bulb" onClick={onClick}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 17c0-3-3-4-3-8a6 6 0 0 1 12 0c0 4-3 5-3 8zM9.5 21h5" />
    </svg>
    Ideas
  </button>
)

interface Props {
  personId: number
  onProblem(problem: unknown): void
  onClose(): void
}

export function Ideas({ personId, onProblem, onClose }: Props) {
  const [ideas, setIdeas] = useState<Idea[] | null>(null)
  const [text, setText] = useState('')
  const [deleting, setDeleting] = useState<number | null>(null)
  const { busy, error, run } = useSubmit()

  useEffect(() => {
    api.loadIdeas().then(setIdeas, (problem: unknown) => {
      onProblem(problem)
      onClose()
    })
  }, [])

  function send(e: SubmitEvent) {
    e.preventDefault()
    void run(async () => {
      setIdeas(await api.sendIdea(personId, text))
      setText('')
    })
  }

  return (
    <Dialog class="ideas" title="Ideas" onClose={onClose}>
      <form onSubmit={send}>
        <label>
          What would make this better?
          <textarea rows={3} required maxLength={LIMITS.idea} value={text} onInput={(e) => setText(e.currentTarget.value)} />
          <small>Everyone in the house can see it, with your name.</small>
        </label>
        {error && <p class="error" role="alert">{error}</p>}
        <button type="submit" class="dark" disabled={busy || !ideas}>Send idea</button>
      </form>
      {!ideas && <p>Loading…</p>}
      {ideas?.length === 0 && <p>No ideas yet.</p>}
      <ul>
        {ideas?.map((idea) => (
          <li key={idea.id}>
            <div>
              <p>{idea.text}</p>
              <small>{idea.name}, {formatDate(idea.sentDate, { month: 'short', day: 'numeric' })}</small>
            </div>
            {deleting === idea.id
              ? <button type="button" class="danger" disabled={busy} onClick={() => void run(async () => setIdeas(await api.deleteIdea(idea.id)))}>Yes, delete it</button>
              : <button type="button" aria-label={`Delete idea: ${idea.text}`} onClick={() => setDeleting(idea.id)}>Delete</button>}
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
