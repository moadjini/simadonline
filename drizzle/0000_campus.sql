CREATE TABLE visitors (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, style TEXT NOT NULL, skin TEXT NOT NULL, color TEXT NOT NULL,
 photo TEXT, photo_id TEXT, inside INTEGER NOT NULL, pose TEXT, voice INTEGER DEFAULT 0,
 hand INTEGER DEFAULT 0, seat INTEGER UNIQUE, deck TEXT, page INTEGER DEFAULT 0, seen INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX visitor_time ON visitors(seen);
--> statement-breakpoint
CREATE TABLE events (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, sender TEXT NOT NULL, recipient TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, sent INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX event_time ON events(sent);
--> statement-breakpoint
CREATE INDEX inbox ON events(recipient,seq);
--> statement-breakpoint
CREATE TABLE pages (id TEXT PRIMARY KEY, owner TEXT NOT NULL, image BLOB NOT NULL, created INTEGER NOT NULL);
