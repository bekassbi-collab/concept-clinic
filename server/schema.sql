CREATE TABLE IF NOT EXISTS leads (
 id TEXT PRIMARY KEY,
 receipt_hash TEXT NOT NULL,
 name TEXT NOT NULL,
 phone TEXT NOT NULL,
 answers TEXT NOT NULL,
 telegram_message_id INTEGER,
 created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS awards (
 phone TEXT PRIMARY KEY,
 discount INTEGER NOT NULL CHECK(discount IN (10,20,30)),
 code TEXT NOT NULL UNIQUE,
 lead_id TEXT NOT NULL,
 notified INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL
);
