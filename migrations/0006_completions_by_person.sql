-- A streak looks up one person's days, latest first.
CREATE INDEX completions_by_person ON completions (person_id, done_date);
