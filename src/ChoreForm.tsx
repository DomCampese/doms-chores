import { useState } from 'preact/hooks'
import { isWhole, LIMITS, MAX_CHORE_POINTS, MAX_EVERY_DAYS, type Chore, type ChoreInput } from '../shared/chores'
import { weekday } from '../shared/dates'
import { describeComeback, WEEKDAYS } from './describe'
import { useSubmit } from './useSubmit'

const POINT_CHOICES = [5, 10, 15, 20, 25]

type RepeatKind = 'once' | 'days' | 'week'
const REPEATS: [RepeatKind, string][] = [
  ['once', 'Just once'],
  ['days', 'Every few days'],
  ['week', 'Weekly'],
]

const repeatOf = (chore?: Chore): RepeatKind =>
  !chore ? 'once' : chore.everyDays !== null ? 'days' : chore.weekday !== null ? 'week' : 'once'

interface Props {
  chore?: Chore
  today: string
  onSave(chore: ChoreInput): Promise<void>
  onDelete(): Promise<void>
}

export function ChoreForm({ chore, today, onSave, onDelete }: Props) {
  const [title, setTitle] = useState(chore?.title ?? '')
  const [points, setPoints] = useState(chore?.points ?? 10)
  const [repeat, setRepeat] = useState(repeatOf(chore))
  const [everyDays, setEveryDays] = useState(chore?.everyDays ?? 3)
  const [day, setDay] = useState(chore?.weekday ?? weekday(today))
  const [dueDate, setDueDate] = useState(chore?.dueDate ?? today)
  const [confirming, setConfirming] = useState(false)
  const { busy, error, run } = useSubmit()

  function submit(e: SubmitEvent) {
    e.preventDefault()
    void run(() =>
      onSave({
        title,
        points,
        everyDays: repeat === 'days' ? everyDays : null,
        weekday: repeat === 'week' ? day : null,
        dueDate,
      }),
    )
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

      <fieldset>
        <legend>Repeats</legend>
        {REPEATS.map(([kind, label]) => (
          <button key={kind} type="button" aria-pressed={repeat === kind} onClick={() => setRepeat(kind)}>{label}</button>
        ))}
      </fieldset>

      {repeat === 'days' && (
        <div>
          <label class="inline">
            Comes back after
            <span class="days">
              <input
                class="short"
                type="number"
                min={1}
                max={MAX_EVERY_DAYS}
                required
                value={everyDays}
                onInput={(e) => setEveryDays(e.currentTarget.valueAsNumber)}
              />
              {everyDays === 1 ? 'day' : 'days'}
            </span>
          </label>
          {isWhole(everyDays, 1, MAX_EVERY_DAYS) && <p class="hint">{describeComeback(everyDays, today)}</p>}
        </div>
      )}
      {repeat === 'week' && (
        <label class="inline">
          Every
          <select value={day} onChange={(e) => setDay(Number(e.currentTarget.value))}>
            {WEEKDAYS.map((name, i) => <option key={name} value={i}>{name}</option>)}
          </select>
        </label>
      )}
      {repeat !== 'week' && (
        <label class="inline">
          Ready to do on
          <input type="date" required value={dueDate} onInput={(e) => setDueDate(e.currentTarget.value)} />
        </label>
      )}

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
