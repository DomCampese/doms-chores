const DAY_MS = 86_400_000

/** Chores turn over at midnight here, wherever the Worker runs. */
const HOUSE_TIME_ZONE = 'America/New_York'

const parseUtc = (date: string) => Date.parse(`${date}T00:00:00Z`)

function toUtcMs(date: string) {
  const ms = parseUtc(date)
  if (Number.isNaN(ms)) throw new RangeError(`Not a date: "${date}"`)
  return ms
}

const fromUtcMs = (ms: number) => new Date(ms).toISOString().slice(0, 10)

export const addDays = (date: string, days: number) =>
  fromUtcMs(toUtcMs(date) + days * DAY_MS)

export const daysBetween = (from: string, to: string) =>
  (toUtcMs(to) - toUtcMs(from)) / DAY_MS

export const weekday = (date: string) => new Date(toUtcMs(date)).getUTCDay()

/** False for days that do not exist, such as February 30, which Date.parse can roll over. */
export const isDate = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^20\d\d-\d\d-\d\d$/.test(value) &&
  !Number.isNaN(parseUtc(value)) &&
  fromUtcMs(parseUtc(value)) === value

export const formatDate = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(toUtcMs(date))

// The en-CA format is YYYY-MM-DD.
export const houseDate = (now: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: HOUSE_TIME_ZONE }).format(now)

/** The Monday on or before the date. */
export const weekStart = (date: string) => addDays(date, -((weekday(date) + 6) % 7))

/** The given day of the week, on or after the date. */
export const onOrAfter = (date: string, day: number) => addDays(date, (day - weekday(date) + 7) % 7)
