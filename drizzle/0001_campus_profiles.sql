ALTER TABLE visitors ADD COLUMN gender TEXT NOT NULL DEFAULT 'neutral';
--> statement-breakpoint
CREATE TABLE campus_profiles (
  owner TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  gender TEXT NOT NULL,
  style TEXT NOT NULL,
  skin TEXT NOT NULL,
  color TEXT NOT NULL,
  portrait TEXT
);
