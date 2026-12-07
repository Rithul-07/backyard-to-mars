-- One row per player per board, holding their best (lowest) time to Mars.
-- board is 'all' for all-time or 'd-YYYYMMDD' for a daily challenge.
CREATE TABLE IF NOT EXISTS scores (
  board TEXT NOT NULL,
  pid   TEXT NOT NULL,            -- a random id the player's browser made; no accounts
  name  TEXT NOT NULL,            -- the company name
  time  REAL NOT NULL,            -- seconds to Mars
  look  TEXT,                     -- the founder colour, for a dot beside the name
  at    INTEGER NOT NULL,         -- when this best was set (ms since epoch)
  PRIMARY KEY (board, pid)
);
CREATE INDEX IF NOT EXISTS scores_by_time ON scores (board, time);

-- Recent submissions, to turn away floods. ip is a salted hash, never the address itself.
CREATE TABLE IF NOT EXISTS recent (
  ip TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS recent_by_ip ON recent (ip, at);
