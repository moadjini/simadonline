ALTER TABLE visitors ADD COLUMN account_key TEXT;
--> statement-breakpoint
ALTER TABLE visitors ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE visitors ADD COLUMN kiss_until INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE seat_locks (
 seat INTEGER PRIMARY KEY CHECK (seat BETWEEN 0 AND 12),
 locked_by TEXT NOT NULL, label TEXT NOT NULL, created INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE movement_holds (
 subject TEXT PRIMARY KEY, ref TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
 label TEXT NOT NULL, inside INTEGER NOT NULL, pose TEXT NOT NULL, until_ms INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE kiss_invites (
 recipient TEXT PRIMARY KEY, sender TEXT UNIQUE NOT NULL, ref TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL
);
