import './NotesArt.css'

const SIZE = 100
const GAP = 8
const FOLD = 22
const LOOKS = {
  ice: ['#c6dcf6', '#9dbfe6'],
  sky: ['#8cc4ee', '#62a5d8'],
  pink: ['#f3a3b7', '#dd7f98'],
}

const NOTES: [column: number, row: number, look: keyof typeof LOOKS][] = [
  [3, 0, 'pink'],
  [1, 1, 'ice'],
  [2, 1, 'sky'],
  [3, 1, 'ice'],
  [0, 2, 'sky'],
  [1, 2, 'pink'],
  [2, 2, 'ice'],
  [3, 2, 'sky'],
]

export const NotesArt = () => (
  <svg class="notes-art" viewBox="0 0 424 316" aria-hidden="true">
    {NOTES.map(([column, row, look]) => (
      <g key={`${column}-${row}`} transform={`translate(${column * (SIZE + GAP)} ${row * (SIZE + GAP)})`}>
        <path d={`M0 0H${SIZE - FOLD}L${SIZE} ${FOLD}V${SIZE}H0z`} fill={LOOKS[look][0]} />
        <path d={`M${SIZE - FOLD} 0V${FOLD}H${SIZE}z`} fill={LOOKS[look][1]} />
      </g>
    ))}
  </svg>
)
