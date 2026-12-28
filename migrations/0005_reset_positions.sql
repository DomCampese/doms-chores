-- A position now means pinned. Before, moving one chore gave all of them a position.
UPDATE chores SET position = NULL;
