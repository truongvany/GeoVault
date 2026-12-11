-- GeoVault D1 Relational Schema (Milestone M5 — T5.1)
-- Apply locally:  npx wrangler d1 execute geovault-db --local --file=./schema.sql
-- Apply remotely: npx wrangler d1 execute geovault-db --remote --file=./schema.sql

CREATE TABLE IF NOT EXISTS players (
  player_id TEXT PRIMARY KEY,
  auth_token_hash TEXT NOT NULL,       -- SHA-256 hex of client-generated secret token
  display_name TEXT NOT NULL,
  progress_json TEXT NOT NULL,         -- Serialized PlayerProgress snapshot (< 64 KB)
  rf INTEGER NOT NULL DEFAULT 0,
  kp INTEGER NOT NULL DEFAULT 0,
  artifact_count INTEGER NOT NULL DEFAULT 0,
  s_grade_count INTEGER NOT NULL DEFAULT 0,
  schema_version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL,         -- Epoch ms for optimistic concurrency guard
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS museum_entries (
  player_id TEXT NOT NULL,
  artifact_id TEXT NOT NULL,
  best_grade TEXT NOT NULL CHECK (best_grade IN ('S', 'A', 'B')),
  discovered_count INTEGER NOT NULL DEFAULT 1,
  first_found_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, artifact_id),
  FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_players_leaderboard
  ON players (artifact_count DESC, kp DESC, s_grade_count DESC, updated_at ASC);

-- Hybrid Auth Accounts (Milestone M6 — T6.1)
CREATE TABLE IF NOT EXISTS accounts (
  user_id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_accounts_username
  ON accounts (username);
