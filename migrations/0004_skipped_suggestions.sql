CREATE TABLE skipped_suggestions (
  title TEXT NOT NULL COLLATE NOCASE,
  skipped_date TEXT NOT NULL,
  PRIMARY KEY (title, skipped_date)
);
