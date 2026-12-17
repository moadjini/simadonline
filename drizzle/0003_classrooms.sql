ALTER TABLE visitors ADD COLUMN class_id INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE movement_holds ADD COLUMN class_id INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE events ADD COLUMN zone INTEGER NOT NULL DEFAULT -1;
--> statement-breakpoint
CREATE INDEX events_by_zone ON events(zone,seq);
--> statement-breakpoint
CREATE TABLE classroom_locks (
 class_id INTEGER NOT NULL, seat INTEGER NOT NULL CHECK (seat BETWEEN 0 AND 12),
 locked_by TEXT NOT NULL, label TEXT NOT NULL, created INTEGER NOT NULL,
 PRIMARY KEY(class_id, seat)
);
