CREATE TABLE IF NOT EXISTS players (
  name_key     TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  pin_salt     TEXT NOT NULL,
  pin_hash     TEXT NOT NULL,
  fails        INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  save         TEXT,
  score        REAL NOT NULL DEFAULT 0,
  score_text   TEXT NOT NULL DEFAULT '0',
  planet       TEXT,
  tier         INTEGER,
  updated_at   INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_players_score ON players(score DESC);
