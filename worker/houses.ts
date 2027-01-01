export interface House {
  /** In every session and on the live updates, so it must never change. */
  id: string
  db: D1Database
  password: string
}

/** Each house has its own database, so no query can reach another house's chores. */
export const listHouses = (env: Env): House[] => [
  { id: '1', db: env.DB, password: env.HOUSE_PASSWORD },
  { id: '2', db: env.DB_2, password: env.HOUSE_PASSWORD_2 },
]
