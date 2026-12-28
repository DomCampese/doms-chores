-- Where someone moved the chore to. Chores without a position go by points, after the ones with.
ALTER TABLE chores ADD COLUMN position INTEGER;
