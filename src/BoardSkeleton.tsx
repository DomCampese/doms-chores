import './Note.css'
import './Standings.css'
import './LabelFilter.css'
import './BoardSkeleton.css'

const COLUMNS = [
  { name: 'todo', label: 'To do', notes: 4 },
  { name: 'doing', label: 'Doing', notes: 1 },
  { name: 'done', label: 'Done this week', notes: 2 },
]

/** The board's shape while it loads. It uses the board's own classes, so nothing moves after. */
export const BoardSkeleton = () => (
  <div class="page skeleton" role="status" aria-label="Loading the board">
    <header class="top" aria-hidden="true">
      <h1>Chores</h1>
      <button type="button" class="plain" disabled>House</button>
      <button type="button" disabled>Add chore</button>
    </header>
    <div class="standings" aria-hidden="true">
      <p><i /><i /></p>
      <ol />
      <p class="week-end"><i /></p>
    </div>
    <div class="columns-bar" aria-hidden="true">
      <nav>
        {COLUMNS.map(({ name }) => <button key={name} type="button" disabled><i /></button>)}
      </nav>
    </div>
    <div class="board" data-column="todo" aria-hidden="true">
      {COLUMNS.map(({ name, label, notes }) => (
        <section key={name} class={name}>
          <h2>{label}</h2>
          <ul class="notes">
            {Array.from({ length: notes }, (_, i) => <li key={i} class="note" />)}
          </ul>
        </section>
      ))}
    </div>
  </div>
)
