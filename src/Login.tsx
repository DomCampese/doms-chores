import { logIn } from './api'
import { NotesArt } from './NotesArt'
import { useSubmit } from './useSubmit'
import './entry.css'

export function Login({ onDone }: { onDone(): void }) {
  const { busy, error, run } = useSubmit()

  function submit(e: SubmitEvent) {
    e.preventDefault()
    const password = new FormData(e.currentTarget as HTMLFormElement).get('password')
    void run(async () => {
      await logIn(String(password))
      onDone()
    })
  }

  return (
    <main class="entry">
      <form onSubmit={submit}>
        <h1>Chores</h1>
        <label>
          Password
          <input name="password" type="password" required autocomplete="current-password" autofocus />
        </label>
        {error && <p class="error" role="alert">{error}</p>}
        <button type="submit" class="light" disabled={busy}>{busy ? 'Checking…' : 'Open'}</button>
      </form>
      <NotesArt />
    </main>
  )
}
