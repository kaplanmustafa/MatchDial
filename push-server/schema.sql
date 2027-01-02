CREATE TABLE IF NOT EXISTS installations (
  auth_hash text PRIMARY KEY,
  token text NOT NULL UNIQUE,
  teams text[] NOT NULL,
  kinds text[] NOT NULL,
  lang text NOT NULL CHECK (lang IN ('tr','en')),
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS challenges (
  id text PRIMARY KEY,
  token text NOT NULL UNIQUE,
  auth_hash text NOT NULL,
  proof_hash text NOT NULL,
  teams text[] NOT NULL,
  kinds text[] NOT NULL,
  lang text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS snapshots (
  match_id text PRIMARY KEY,
  state jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS deliveries (
  event_id text NOT NULL,
  auth_hash text NOT NULL REFERENCES installations(auth_hash) ON DELETE CASCADE,
  event jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  state text NOT NULL DEFAULT 'pending',
  ticket text,
  PRIMARY KEY(event_id, auth_hash)
);
CREATE INDEX IF NOT EXISTS deliveries_pending ON deliveries(state, created_at);
CREATE INDEX IF NOT EXISTS installations_expiry ON installations(expires_at);
CREATE TABLE IF NOT EXISTS live_activities (
  auth_hash text PRIMARY KEY REFERENCES installations(auth_hash) ON DELETE CASCADE,
  activity_id text NOT NULL,
  match_id text NOT NULL,
  token text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  last_observed double precision NOT NULL DEFAULT 0,
  last_attempt_at timestamptz
);
CREATE INDEX IF NOT EXISTS live_activities_match ON live_activities(match_id);
-- One row per UTC day: provider requests already spent.
CREATE TABLE IF NOT EXISTS feed_usage (
  day date PRIMARY KEY,
  used integer NOT NULL
);
CREATE TABLE IF NOT EXISTS feed_state (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
