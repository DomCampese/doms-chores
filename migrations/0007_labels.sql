-- Each finished chore keeps a copy, as it does for the title.
ALTER TABLE chores ADD COLUMN label TEXT COLLATE NOCASE;
ALTER TABLE completions ADD COLUMN label TEXT;
