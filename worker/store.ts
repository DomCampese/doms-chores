import {
  MAX_PEOPLE,
  POINTS_PER_DAY_WAITED,
  worth,
  type Board,
  type Chore,
  type ChoreInput,
  type Completion,
  type Goal,
  type Idea,
  type Person,
  type Score,
} from '../shared/chores'
import { addDays, weekStart } from '../shared/dates'
import { HISTORY_DAYS, suggest, type PastChore, type Skip } from '../shared/suggestions'

interface ChoreRow {
  id: string
  title: string
  points: number
  label: string | null
  due_date: string
  claimed_by: number | null
  claimed_date: string | null
  position: number | null
}

const MAX_LABELS = 8

const choreFrom = (row: ChoreRow): Chore => ({
  id: row.id,
  title: row.title,
  points: row.points,
  label: row.label,
  dueDate: row.due_date,
  claimedBy: row.claimed_by,
  claimedDate: row.claimed_date,
  position: row.position,
})

const goalFor = (db: D1Database, week: string) =>
  db
    .prepare('SELECT name, points FROM goals WHERE week_start <= ? ORDER BY week_start DESC LIMIT 1')
    .bind(week)

/** Today is still open, so a run that ends yesterday counts. */
const peopleWithStreaks = (db: D1Database, today: string) =>
  db
    .prepare(
      `WITH RECURSIVE run (person_id, day, days) AS (
         SELECT person_id, MAX(done_date), 1 FROM completions
         WHERE done_date >= ? GROUP BY person_id
         UNION ALL
         SELECT person_id, date(day, '-1 day'), days + 1 FROM run
         WHERE EXISTS (
           SELECT 1 FROM completions AS c WHERE c.person_id = run.person_id AND c.done_date = date(day, '-1 day')
         )
       )
       SELECT id, name, COALESCE((SELECT MAX(days) FROM run WHERE person_id = people.id), 0) AS streak
       FROM people WHERE removed = 0 ORDER BY id`,
    )
    .bind(addDays(today, -1))

export async function readBoard(db: D1Database, today: string): Promise<Board> {
  const week = weekStart(today)
  const lastWeek = addDays(week, -7)
  const historyStart = addDays(today, -HISTORY_DAYS)
  const [people, goal, choreRows, done, lastGoal, scores, history, skips, labels] = await db.batch([
    peopleWithStreaks(db, today),
    goalFor(db, week),
    db.prepare('SELECT * FROM chores WHERE due_date IS NOT NULL ORDER BY due_date, title'),
    db
      .prepare(
        `SELECT id, title, label, person_id AS personId, points, done_date AS doneDate
         FROM completions WHERE done_date >= ? ORDER BY id DESC`,
      )
      .bind(week),
    goalFor(db, lastWeek),
    db
      .prepare(
        `SELECT name, SUM(points) AS points, COUNT(*) AS chores
         FROM completions JOIN people ON people.id = person_id
         WHERE done_date >= ? AND done_date < ? GROUP BY person_id ORDER BY points DESC, name`,
      )
      .bind(lastWeek, week),
    db
      .prepare(
        `SELECT title, label, done_date AS doneDate,
           points - MAX(0, julianday(claimed_date) - julianday(due_date)) * ${POINTS_PER_DAY_WAITED} AS points
         FROM completions WHERE done_date >= ? ORDER BY done_date, id`,
      )
      .bind(historyStart),
    db
      .prepare('SELECT title, skipped_date AS skippedDate FROM skipped_suggestions WHERE skipped_date >= ?')
      .bind(historyStart),
    db
      .prepare('SELECT label FROM chores WHERE label IS NOT NULL GROUP BY label ORDER BY COUNT(*) DESC, label LIMIT ?')
      .bind(MAX_LABELS),
  ])
  const chores = (choreRows.results as ChoreRow[]).map(choreFrom)
  return {
    today,
    people: people.results as Person[],
    goal: goal.results[0] as Goal,
    chores,
    labels: (labels.results as { label: string }[]).map(({ label }) => label),
    done: done.results as Completion[],
    lastWeek: { weekStart: lastWeek, goal: lastGoal.results[0] as Goal, scores: scores.results as Score[] },
    suggestions: suggest(
      history.results as PastChore[],
      skips.results as Skip[],
      chores.map(({ title }) => title),
      today,
    ),
  }
}

/** False if the house is full. Adding someone who left brings them back. */
export async function addPerson(db: D1Database, name: string) {
  const { meta } = await db
    .prepare(
      `INSERT INTO people (name) SELECT ? WHERE (SELECT COUNT(*) FROM people WHERE removed = 0) < ?
       ON CONFLICT (name) DO UPDATE SET removed = 0`,
    )
    .bind(name, MAX_PEOPLE)
    .run()
  return meta.changes > 0
}

export const removePerson = (db: D1Database, id: number) =>
  db.batch([
    db.prepare('UPDATE people SET removed = 1 WHERE id = ?').bind(id),
    db.prepare('UPDATE chores SET claimed_by = NULL, claimed_date = NULL WHERE claimed_by = ?').bind(id),
  ])

export const setGoal = (db: D1Database, today: string, { name, points }: Goal) =>
  db
    .prepare('INSERT OR REPLACE INTO goals (week_start, name, points) VALUES (?, ?, ?)')
    .bind(weekStart(today), name, points)
    .run()

export const addChore = (db: D1Database, { title, points, label }: ChoreInput, today: string) =>
  db
    .prepare(
      'INSERT INTO chores (id, title, points, label, due_date) VALUES (?, ?, ?, ?, ?)',
    )
    .bind(crypto.randomUUID(), title, points, label, today)
    .run()

export async function updateChore(db: D1Database, id: string, { title, points, label }: ChoreInput) {
  const { meta } = await db
    .prepare(
      'UPDATE chores SET title = ?, points = ?, label = ? WHERE id = ? AND due_date IS NOT NULL',
    )
    .bind(title, points, label, id)
    .run()
  return meta.changes > 0
}

export const deleteChore = (db: D1Database, id: string) =>
  db.prepare('DELETE FROM chores WHERE id = ?').bind(id).run()

/** Pins these chores in this order and unpins the rest. */
export const pinChores = (db: D1Database, ids: string[]) =>
  db
    .prepare('UPDATE chores SET position = (SELECT key FROM json_each(?) WHERE value = chores.id)')
    .bind(JSON.stringify(ids))
    .run()

/** False if someone else has it, or it is not due yet. */
export async function claimChore(db: D1Database, id: string, personId: number, today: string) {
  const { meta } = await db
    .prepare(
      `UPDATE chores SET claimed_by = ?1, claimed_date = ?2
       WHERE id = ?3 AND claimed_by IS NULL AND due_date <= ?2
         AND EXISTS (SELECT 1 FROM people WHERE id = ?1 AND removed = 0)`,
    )
    .bind(personId, today, id)
    .run()
  return meta.changes > 0
}

export const releaseChore = (db: D1Database, id: string) =>
  db.prepare('UPDATE chores SET claimed_by = NULL, claimed_date = NULL WHERE id = ?').bind(id).run()

/** False if nobody has it, for example because it was finished in another tab. */
export async function finishChore(db: D1Database, id: string, today: string) {
  const row = await db
    .prepare('SELECT * FROM chores WHERE id = ? AND claimed_by IS NOT NULL')
    .bind(id)
    .first<ChoreRow>()
  if (!row) return false
  const chore = choreFrom(row)
  // Both statements check the claim again, so finishing twice at once scores once.
  const [added] = await db.batch([
    db
      .prepare(
        `INSERT INTO completions (chore_id, title, label, person_id, points, done_date, due_date, claimed_date)
         SELECT id, title, label, claimed_by, ?, ?, due_date, claimed_date
         FROM chores WHERE id = ? AND claimed_by = ? AND due_date = ?`,
      )
      .bind(worth(chore, today), today, id, chore.claimedBy, chore.dueDate),
    db
      .prepare(
        `UPDATE chores SET due_date = NULL, claimed_by = NULL, claimed_date = NULL
         WHERE id = ? AND claimed_by = ? AND due_date = ?`,
      )
      .bind(id, chore.claimedBy, chore.dueDate),
  ])
  return added.meta.changes > 0
}

/**
 * Takes the points back and gives the chore back to whoever finished it. Only the points change
 * if the chore was finished again or claimed since. Past weeks stay as they were.
 */
export async function undoCompletion(db: D1Database, id: number, today: string) {
  const week = weekStart(today)
  const [, removed] = await db.batch([
    db
      .prepare(
        `UPDATE chores SET due_date = c.due_date, claimed_by = c.person_id, claimed_date = c.claimed_date
         FROM completions AS c
         WHERE c.id = ?1 AND c.done_date >= ?2 AND chores.id = c.chore_id AND chores.claimed_by IS NULL
           AND EXISTS (SELECT 1 FROM people WHERE id = c.person_id AND removed = 0)
           AND NOT EXISTS (SELECT 1 FROM completions WHERE chore_id = c.chore_id AND id > c.id)`,
      )
      .bind(id, week),
    db.prepare('DELETE FROM completions WHERE id = ? AND done_date >= ?').bind(id, week),
  ])
  return removed.meta.changes > 0
}

export async function listIdeas(db: D1Database) {
  const { results } = await db
    .prepare(
      `SELECT ideas.id, name, text, sent_date AS sentDate
       FROM ideas JOIN people ON people.id = person_id ORDER BY ideas.id DESC`,
    )
    .all<Idea>()
  return results
}

/** False if that person was removed. */
export async function addIdea(db: D1Database, personId: number, text: string, today: string) {
  const { meta } = await db
    .prepare(
      `INSERT INTO ideas (person_id, text, sent_date)
       SELECT id, ?, ? FROM people WHERE id = ? AND removed = 0`,
    )
    .bind(text, today, personId)
    .run()
  return meta.changes > 0
}

export const deleteIdea = (db: D1Database, id: number) =>
  db.prepare('DELETE FROM ideas WHERE id = ?').bind(id).run()

export const skipSuggestion = (db: D1Database, title: string, today: string) =>
  db.prepare('INSERT OR IGNORE INTO skipped_suggestions VALUES (?, ?)').bind(title, today).run()
