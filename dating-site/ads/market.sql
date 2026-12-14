CREATE SCHEMA IF NOT EXISTS mx;

CREATE TABLE IF NOT EXISTS mx.accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(email) AND length(email) <= 254),
  password_hash text NOT NULL,
  display_name text NOT NULL CHECK (length(btrim(display_name)) BETWEEN 2 AND 60),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mx.sessions (
  token_hash text PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES mx.accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON mx.sessions(expires_at);

CREATE TABLE IF NOT EXISTS mx.campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES mx.accounts(id),
  category text NOT NULL CHECK(category IN ('ux','app','survey','text','data','other')),
  title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 120),
  instruction text NOT NULL CHECK(length(btrim(instruction)) BETWEEN 1 AND 3000),
  reward bigint NOT NULL CHECK(reward BETWEEN 1 AND 700000),
  fee bigint GENERATED ALWAYS AS ((reward * 3 + 6) / 7) STORED,
  state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','completed','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS campaigns_catalog ON mx.campaigns(state,created_at DESC);
CREATE INDEX IF NOT EXISTS campaigns_owner ON mx.campaigns(owner_id,created_at DESC);

CREATE TABLE IF NOT EXISTS mx.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES mx.campaigns(id),
  worker_id uuid NOT NULL REFERENCES mx.accounts(id),
  deadline timestamptz NOT NULL,
  state text NOT NULL CHECK(state IN ('reserved','submitted','revision','rejected','approved')),
  evidence text CHECK(length(evidence) <= 3000),
  review_note text CHECK(length(review_note) <= 2000),
  UNIQUE(campaign_id,worker_id)
);
CREATE INDEX IF NOT EXISTS reports_worker ON mx.reports(worker_id,campaign_id);

CREATE TABLE IF NOT EXISTS mx.transfers (
  id text PRIMARY KEY,
  debit text NOT NULL,
  credit text NOT NULL CHECK(credit <> debit),
  amount bigint NOT NULL CHECK(amount > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS transfers_debit ON mx.transfers(debit);
CREATE INDEX IF NOT EXISTS transfers_credit ON mx.transfers(credit);

CREATE OR REPLACE FUNCTION mx.balance(account text) RETURNS bigint
LANGUAGE sql STABLE AS $$
  SELECT coalesce((SELECT sum(amount) FROM mx.transfers WHERE credit = account),0)::bigint
    - coalesce((SELECT sum(amount) FROM mx.transfers WHERE debit = account),0)::bigint
$$;

CREATE OR REPLACE FUNCTION mx.publish(
  owner uuid, kind text, name text, instructions text, reward_amount bigint
) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
  campaign mx.campaigns;
  source text := 'buyer:' || owner;
BEGIN
  PERFORM 1 FROM mx.accounts WHERE id = owner FOR UPDATE;
  INSERT INTO mx.campaigns(owner_id,category,title,instruction,reward)
    VALUES(owner,kind,name,instructions,reward_amount) RETURNING * INTO campaign;
  IF mx.balance(source) < campaign.reward + campaign.fee THEN
    RAISE EXCEPTION 'Insufficient test balance';
  END IF;
  INSERT INTO mx.transfers(id,debit,credit,amount)
    VALUES('reserve:' || campaign.id,source,'campaign:' || campaign.id,campaign.reward + campaign.fee);
  RETURN campaign.id;
END
$$;

CREATE OR REPLACE FUNCTION mx.claim(task uuid, worker uuid) RETURNS timestamptz
LANGUAGE plpgsql AS $$
DECLARE
  campaign mx.campaigns;
  until_time timestamptz := now() + interval '30 minutes';
BEGIN
  SELECT * INTO campaign FROM mx.campaigns WHERE id = task FOR UPDATE;
  IF NOT FOUND OR campaign.owner_id = worker OR campaign.state <> 'open' THEN
    RAISE EXCEPTION 'Campaign unavailable';
  END IF;
  IF EXISTS(SELECT 1 FROM mx.reports WHERE campaign_id = task
    AND (state IN ('submitted','approved') OR (state IN ('reserved','revision') AND deadline > now()))) THEN
    RAISE EXCEPTION 'Slot unavailable';
  END IF;
  INSERT INTO mx.reports(campaign_id,worker_id,deadline,state)
    VALUES(task,worker,until_time,'reserved')
    ON CONFLICT(campaign_id,worker_id) DO UPDATE SET deadline=EXCLUDED.deadline,
      state='reserved',evidence=NULL,review_note=NULL
    WHERE mx.reports.state IN ('reserved','revision') AND mx.reports.deadline <= now();
  IF NOT FOUND THEN RAISE EXCEPTION 'Already participated'; END IF;
  RETURN until_time;
END
$$;

CREATE OR REPLACE FUNCTION mx.submit(task uuid, worker uuid, report_text text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF length(btrim(coalesce(report_text,''))) NOT BETWEEN 1 AND 3000 THEN
    RAISE EXCEPTION 'Invalid report';
  END IF;
  PERFORM 1 FROM mx.campaigns WHERE id = task AND state='open' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Campaign unavailable'; END IF;
  UPDATE mx.reports SET evidence=report_text,state='submitted'
    WHERE campaign_id=task AND worker_id=worker AND state IN ('reserved','revision') AND deadline>now();
  IF NOT FOUND THEN RAISE EXCEPTION 'Reservation unavailable'; END IF;
END
$$;

CREATE OR REPLACE FUNCTION mx.review(task uuid, owner uuid, report_id uuid, decision text, note text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  campaign mx.campaigns;
  worker uuid;
BEGIN
  IF decision IS NULL OR decision NOT IN ('approved','rejected','revision') THEN
    RAISE EXCEPTION 'Invalid decision';
  END IF;
  IF decision <> 'approved' AND length(btrim(coalesce(note,''))) NOT BETWEEN 1 AND 2000 THEN
    RAISE EXCEPTION 'Review reason required';
  END IF;
  SELECT * INTO campaign FROM mx.campaigns WHERE id=task AND owner_id=owner AND state='open' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Campaign unavailable'; END IF;
  UPDATE mx.reports SET state=decision,review_note=note,
    deadline=CASE WHEN decision='revision' THEN now()+interval '30 minutes' ELSE deadline END
    WHERE id=report_id AND campaign_id=task AND state='submitted' RETURNING worker_id INTO worker;
  IF NOT FOUND THEN RAISE EXCEPTION 'Report unavailable'; END IF;
  IF decision='approved' THEN
    UPDATE mx.campaigns SET state='completed' WHERE id=task;
    INSERT INTO mx.transfers(id,debit,credit,amount) VALUES
      ('reward:' || task,'campaign:' || task,'worker:' || worker,campaign.reward),
      ('fee:' || task,'campaign:' || task,'platform',campaign.fee);
  END IF;
END
$$;
