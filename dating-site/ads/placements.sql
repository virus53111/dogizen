CREATE TABLE IF NOT EXISTS mx.placements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES mx.accounts(id),
  title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 120),
  description text NOT NULL CHECK(length(btrim(description)) BETWEEN 1 AND 500),
  cents integer NOT NULL CHECK(cents > 0),
  invoice_id bigint UNIQUE,
  checkout_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
