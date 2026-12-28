CREATE TABLE people (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  removed INTEGER NOT NULL DEFAULT 0
);

-- A finished chore that does not repeat has no due_date.
CREATE TABLE chores (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  points INTEGER NOT NULL,
  every_days INTEGER,
  weekday INTEGER,
  due_date TEXT,
  claimed_by INTEGER,
  claimed_date TEXT
);

-- The title is a copy, so deleting a chore keeps the points it earned.
CREATE TABLE completions (
  id INTEGER PRIMARY KEY,
  chore_id TEXT NOT NULL,
  title TEXT NOT NULL,
  person_id INTEGER NOT NULL,
  points INTEGER NOT NULL,
  done_date TEXT NOT NULL,
  due_date TEXT NOT NULL,
  claimed_date TEXT NOT NULL
);

CREATE INDEX completions_by_date ON completions (done_date);

-- A week without a row uses the latest goal before it.
CREATE TABLE goals (
  week_start TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  points INTEGER NOT NULL
);

INSERT INTO goals VALUES ('2026-01-05', 'Takeout night', 300);

CREATE TABLE rate_limits (
  bucket TEXT PRIMARY KEY,
  hits INTEGER NOT NULL,
  resets_at INTEGER NOT NULL
);
