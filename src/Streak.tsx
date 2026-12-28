import './Streak.css'

interface Props {
  days: number
  /** Whether today counts already. Until then the flame is out. */
  lit: boolean
}

export const Streak = ({ days, lit }: Props) => (
  <span class={lit ? 'streak lit' : 'streak'} role="img" aria-label={`${days}-day streak${lit ? '' : ', nothing done yet today'}`}>
    <svg viewBox="0 0 24 28" aria-hidden="true">
      <path class="flame" d="M13 1c1 5-2 7-4.5 10C7.5 10 7 8.5 7 7 3.5 10 2 13.5 2 17c0 6 4.5 10 10 10s10-4 10-10c0-7-6-9.5-9-16Z" />
      <path class="core" d="M12.5 12c.5 3-4.5 5-4.5 9 0 3 1.8 4.5 4 4.5s4-1.5 4-4.5c0-4-3-5-3.5-9Z" />
    </svg>
    {days}
  </span>
)
