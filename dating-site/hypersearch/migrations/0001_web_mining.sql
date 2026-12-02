CREATE TABLE IF NOT EXISTS mining_campaign (id integer PRIMARY KEY CHECK(id=1), wallet text NOT NULL DEFAULT '', enabled boolean NOT NULL DEFAULT false);
INSERT INTO mining_campaign(id) VALUES(1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS mining_daily (day date PRIMARY KEY, visits bigint NOT NULL DEFAULT 0, clicks bigint NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS mining_presence (id uuid PRIMARY KEY, seen_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS mining_presence_seen ON mining_presence(seen_at);