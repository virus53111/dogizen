ALTER TABLE mining_presence ADD COLUMN IF NOT EXISTS first_seen timestamptz;
ALTER TABLE mining_presence ADD COLUMN IF NOT EXISTS left_at timestamptz;
ALTER TABLE mining_presence ADD COLUMN IF NOT EXISTS label text NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS mining_worker_observations (
 wallet text NOT NULL, name text NOT NULL, client text NOT NULL, first_seen timestamptz NOT NULL DEFAULT now(),
 observed_at timestamptz NOT NULL DEFAULT now(), last_share timestamptz, shares bigint NOT NULL, hashrate double precision NOT NULL,
 PRIMARY KEY(wallet,name,client)
);
CREATE TABLE IF NOT EXISTS mining_pool_samples (
 wallet text NOT NULL, bucket timestamptz NOT NULL, observed_at timestamptz NOT NULL,
 hashrate double precision NOT NULL, shares bigint NOT NULL, pending numeric NOT NULL, flight numeric NOT NULL, paid numeric NOT NULL, active integer NOT NULL,
 PRIMARY KEY(wallet,bucket)
);