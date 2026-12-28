import { useCallback, useEffect, useRef, useState } from 'preact/hooks'
import { daysWaited, inOrder, worth, type Board, type Chore, type ChoreInput, type Completion } from '../shared/chores'
import * as api from './api'
import { BoardSkeleton } from './BoardSkeleton'
import { ChoreForm } from './ChoreForm'
import { Confetti } from './Confetti'
import { describeDue, describeWait } from './describe'
import { Dialog } from './Dialog'
import { House } from './House'
import { Ideas } from './Ideas'
import { watchChanges } from './liveUpdates'
import { Login } from './Login'
import { Note } from './Note'
import { PersonPicker } from './PersonPicker'
import { PinButton } from './PinButton'
import { SortableNotes } from './SortableNotes'
import { Standings } from './Standings'
import { Suggestions } from './Suggestions'
import { Version } from './Version'
import { WeekResults } from './WeekResults'

type Column = 'todo' | 'doing' | 'done'
type Panel = { name: 'chore'; chore?: Chore } | { name: 'house' } | { name: 'ideas' }

const REFRESH_MS = 30_000
const OLD_DAYS = 3

const lookFor = (waited: number) => (waited >= OLD_DAYS ? 'old' : waited ? 'waiting' : 'fresh')

export function App() {
  const [signedIn, setSignedIn] = useState(api.hasSession)
  const [board, setBoard] = useState<Board | null>(null)
  const [personId, setPersonId] = useState(api.savedPerson)
  const [column, setColumn] = useState<Column>('todo')
  const [panel, setPanel] = useState<Panel | null>(null)
  const [error, setError] = useState('')
  /** The chore or completion with a request running. */
  const [busyId, setBusyId] = useState<string | number | null>(null)
  const [justDone, setJustDone] = useState<Completion | null>(null)
  const [seenWeek, setSeenWeek] = useState(api.seenWeek)
  /** A new board would move the notes under someone's finger. */
  const isDragging = useRef(false)
  const closePanel = () => setPanel(null)

  const signOut = useCallback(() => {
    api.endSession()
    setBoard(null)
    setPanel(null)
    setSignedIn(false)
  }, [])

  const showError = useCallback(
    (problem: unknown) => {
      if (problem instanceof api.ApiError && problem.status === 401) signOut()
      else setError((problem as Error).message)
    },
    [signOut],
  )

  const refresh = useCallback(async () => {
    try {
      const next = await api.loadBoard()
      if (!isDragging.current) setBoard(next)
      setError('')
    } catch (problem) {
      showError(problem)
    }
  }, [showError])

  useEffect(() => {
    if (!signedIn) return
    void refresh()
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const stopWatching = watchChanges(() => void refresh())
    // In case the live updates are cut off, and for midnight.
    const timer = setInterval(refreshIfVisible, REFRESH_MS)
    document.addEventListener('visibilitychange', refreshIfVisible)
    return () => {
      stopWatching()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshIfVisible)
    }
  }, [signedIn, refresh])

  if (!signedIn) return <Login onDone={() => setSignedIn(true)} />
  if (!board) {
    // Without a saved person, the next page asks for a name and is not the board.
    if (personId && !error) return <BoardSkeleton />
    return (
      <main class="entry">
        {error
          ? <p class="error" role="alert">{error} <button type="button" onClick={() => void refresh()}>Try again</button></p>
          : <p class="loading">Loading the board…</p>}
      </main>
    )
  }

  const me = board.people.find(({ id }) => id === personId)
  const pickPerson = (id: number) => {
    api.savePerson(id)
    setPersonId(id)
  }
  if (!me) return <PersonPicker people={board.people} onPick={pickPerson} onChanged={setBoard} />

  const { today, lastWeek } = board
  const nameOf = (id: number | null) => board.people.find((person) => person.id === id)?.name ?? 'A past roommate'
  const doing = board.chores.filter((chore) => chore.claimedBy !== null)
  const free = board.chores.filter((chore) => chore.claimedBy === null)
  const todo = inOrder(free.filter((chore) => chore.dueDate <= today), today)
  const later = free.filter((chore) => chore.dueDate > today)
  const isNew = board.chores.length + board.done.length + board.suggestions.length === 0
  const showResults = lastWeek.scores.length > 0 && (seenWeek ?? '') < lastWeek.weekStart

  /** Null if it failed. After a conflict the board is out of date, so it loads again. */
  async function change(id: string | number, action: () => Promise<Board>) {
    if (busyId !== null) return null
    setBusyId(id)
    setError('')
    try {
      const next = await action()
      setBoard(next)
      setJustDone(null)
      return next
    } catch (problem) {
      if (problem instanceof api.ApiError && problem.status === 409) await refresh()
      showError(problem)
      return null
    } finally {
      setBusyId(null)
    }
  }

  async function finish(chore: Chore) {
    const next = await change(chore.id, () => api.finish(chore.id))
    if (next) setJustDone(next.done[0])
  }

  async function savePinned(todoIds: string[]) {
    if (!board) return
    // A claimed chore stays pinned, in case it is put back.
    const claimed = board.chores.filter((chore) => chore.claimedBy !== null && chore.position !== null)
    const ids = [...todoIds, ...claimed.map(({ id }) => id)]
    const position = (id: string) => (ids.includes(id) ? ids.indexOf(id) : null)
    setBoard({ ...board, chores: board.chores.map((chore) => ({ ...chore, position: position(chore.id) })) })
    if (!(await change('pinned', () => api.savePinned(ids)))) setBoard(board)
  }

  const pinned = todo.filter(({ position }) => position !== null).map(({ id }) => id)

  const togglePin = (id: string) =>
    void savePinned(pinned.includes(id) ? pinned.filter((other) => other !== id) : [...pinned, id])

  /** Pins the chore and all above it, or the order by points would move them again. */
  function move(from: number, to: number) {
    const ids = todo.map(({ id }) => id)
    ids.splice(to, 0, ...ids.splice(from, 1))
    const pinnedCount = from < pinned.length ? pinned.length : pinned.length + 1
    void savePinned(ids.slice(0, Math.max(to + 1, pinnedCount)))
  }

  async function saveChore(id: string | undefined, input: ChoreInput) {
    setBoard(await (id ? api.saveChore(id, input) : api.addChore(input)))
    closePanel()
  }

  const edit = (chore: Chore) => () => setPanel({ name: 'chore', chore })

  const columns: { key: Column; label: string; count: number }[] = [
    { key: 'todo', label: 'To do', count: todo.length },
    { key: 'doing', label: 'Doing', count: doing.length },
    { key: 'done', label: 'Done', count: board.done.length },
  ]

  return (
    <div class="page">
      <header class="top">
        <h1>Chores</h1>
        <button type="button" class="plain" onClick={() => setPanel({ name: 'house' })}>House</button>
        <button type="button" onClick={() => setPanel({ name: 'chore' })}>Add chore</button>
      </header>
      <Standings board={board} onShowIdeas={() => setPanel({ name: 'ideas' })} />

      <nav aria-label="Columns">
        {columns.map(({ key, label, count }) => (
          <button key={key} type="button" aria-pressed={column === key} onClick={() => setColumn(key)}>{label} {count}</button>
        ))}
      </nav>

      {error && <p class="error banner" role="alert">{error}</p>}

      <main class="board" data-column={column}>
        <section class="todo">
          <h2>To do</h2>
          {isNew && (
            <div class="empty">
              <p>The board is empty. Add the chores your place needs, with points for how much work each one is.</p>
              <button type="button" class="light" onClick={() => setPanel({ name: 'chore' })}>Add the first chore</button>
            </div>
          )}
          {todo.length === 0 && !isNew && <p class="empty">Nothing to do right now.</p>}
          <SortableNotes onDragging={(dragging) => { isDragging.current = dragging }} onMove={move}>
            {todo.map((chore) => (
              <Note
                key={chore.id}
                look={lookFor(daysWaited(chore, today))}
                title={chore.title}
                detail={describeWait(chore, today)}
                points={worth(chore, today)}
                onEdit={edit(chore)}
                pin={<PinButton title={chore.title} pinned={chore.position !== null} onToggle={() => togglePin(chore.id)} />}
              >
                <button type="button" class="dark" disabled={busyId === chore.id} aria-label={`Claim ${chore.title}`} onClick={() => void change(chore.id, () => api.claim(chore.id, me.id))}>Claim</button>
              </Note>
            ))}
          </SortableNotes>
          {board.suggestions.length > 0 && (
            <Suggestions
              suggestions={board.suggestions}
              today={today}
              busy={busyId !== null}
              onAdd={({ title, points }) => void change(title, () => api.addChore({ title, points }))}
              onSkip={({ title }) => void change(title, () => api.skipSuggestion(title))}
            />
          )}
          {later.length > 0 && (
            <div class="later">
              <h3>Coming up</h3>
              <ul>
                {later.map((chore) => (
                  <li key={chore.id}>
                    <button type="button" onClick={edit(chore)}>
                      <span>{chore.title}</span>
                      <b>{describeDue(chore.dueDate, today)}</b>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section class="doing">
          <h2>Doing</h2>
          {doing.length === 0 && <p class="empty">Nobody has claimed a chore.</p>}
          <ul class="notes">
            {doing.map((chore) => {
              const mine = chore.claimedBy === me.id
              return (
                <Note
                  key={chore.id}
                  look={lookFor(daysWaited(chore, today))}
                  title={chore.title}
                  detail={mine ? 'You have it' : `${nameOf(chore.claimedBy)} has it`}
                  points={worth(chore, today)}
                  onEdit={edit(chore)}
                >
                  {mine && <button type="button" class="dark" disabled={busyId === chore.id} aria-label={`Finish ${chore.title}`} onClick={() => void finish(chore)}>Done</button>}
                  <button type="button" class="link" disabled={busyId === chore.id} aria-label={`Put back ${chore.title}`} onClick={() => void change(chore.id, () => api.putBack(chore.id))}>Put back</button>
                </Note>
              )
            })}
          </ul>
        </section>

        <section class="done">
          <h2>Done this week</h2>
          {board.done.length === 0 && <p class="empty">Nothing finished yet this week.</p>}
          <ul class="notes">
            {board.done.map((completion) => (
              <Note
                key={completion.id}
                look="fresh"
                title={completion.title}
                detail={`${completion.personId === me.id ? 'You' : nameOf(completion.personId)} did it`}
                points={completion.points}
              >
                <button type="button" class="link" disabled={busyId === completion.id} aria-label={`Undo ${completion.title}`} onClick={() => void change(completion.id, () => api.undo(completion.id))}>Undo</button>
              </Note>
            ))}
          </ul>
        </section>
      </main>
      <Version />

      <div class="toast" role="status">
        {justDone && (
          <p>
            <b>+{justDone.points}</b> <span>{justDone.title}</span>
            <button type="button" class="link" disabled={busyId !== null} onClick={() => void change(justDone.id, () => api.undo(justDone.id))}>Undo</button>
            <button type="button" class="link" onClick={() => setJustDone(null)}>Close</button>
          </p>
        )}
      </div>
      {justDone && <Confetti key={justDone.id} />}

      {panel?.name === 'chore' && (
        <Dialog key={panel.chore?.id ?? 'new'} title={panel.chore ? 'Edit chore' : 'Add chore'} onClose={closePanel}>
          <ChoreForm
            chore={panel.chore}
            onSave={(input) => saveChore(panel.chore?.id, input)}
            onDelete={async () => {
              setBoard(await api.deleteChore(panel.chore!.id))
              closePanel()
            }}
          />
        </Dialog>
      )}
      {panel?.name === 'house' && (
        <Dialog key="house" title="House" onClose={closePanel}>
          <House
            board={board}
            me={me}
            onChanged={setBoard}
            onSwitchPerson={() => {
              closePanel()
              pickPerson(0)
            }}
            onSignOut={signOut}
          />
        </Dialog>
      )}
      {panel?.name === 'ideas' && <Ideas personId={me.id} onProblem={showError} onClose={closePanel} />}
      {showResults && (
        <WeekResults
          lastWeek={lastWeek}
          onClose={() => {
            api.saveSeenWeek(lastWeek.weekStart)
            setSeenWeek(lastWeek.weekStart)
          }}
        />
      )}
    </div>
  )
}
