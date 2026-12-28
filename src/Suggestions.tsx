import type { Suggestion } from '../shared/suggestions'
import { describeHabit } from './describe'
import './Suggestions.css'

interface Props {
  suggestions: Suggestion[]
  today: string
  busy: boolean
  onAdd(suggestion: Suggestion): void
  onSkip(suggestion: Suggestion): void
}

export const Suggestions = ({ suggestions, today, busy, onAdd, onSkip }: Props) => (
  <div class="suggestions">
    <h3>Suggested this week</h3>
    <ul>
      {suggestions.map((suggestion) => (
        <li key={suggestion.title}>
          <span>{suggestion.title}<small>{describeHabit(suggestion, today)}, {suggestion.points} points</small></span>
          <button type="button" class="link" disabled={busy} aria-label={`Skip ${suggestion.title}`} onClick={() => onSkip(suggestion)}>Skip</button>
          <button type="button" class="light" disabled={busy} aria-label={`Add ${suggestion.title}`} onClick={() => onAdd(suggestion)}>Add</button>
        </li>
      ))}
    </ul>
  </div>
)
