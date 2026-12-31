import type { ComponentChildren } from 'preact'
import './Note.css'

interface Props {
  look: 'fresh' | 'waiting' | 'old'
  title: string
  detail: string
  label: string | null
  points: number
  onEdit?(): void
  children?: ComponentChildren
}

export const Note = ({ look, title, detail, label, points, onEdit, children }: Props) => (
  <li class={`note ${look}`}>
    <h3>{onEdit ? <button type="button" class="title" onClick={onEdit}>{title}</button> : title}</h3>
    <p>{detail}</p>
    {label && <span class="label">{label}</span>}
    <div class="note-foot">
      <b aria-label={`${points} points`}>{points}</b>
      {children}
    </div>
  </li>
)
