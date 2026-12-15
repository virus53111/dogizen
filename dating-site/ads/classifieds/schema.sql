CREATE SCHEMA IF NOT EXISTS classifieds;

CREATE TABLE IF NOT EXISTS classifieds.categories (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z][a-z-]{1,39}$'),
  names jsonb NOT NULL CHECK (jsonb_typeof(names) = 'object' AND names ?& ARRAY['ru','lv','en'])
);
INSERT INTO classifieds.categories VALUES
  ('property','{"ru":"Недвижимость","lv":"Nekustamais īpašums","en":"Property"}'),
  ('vehicles','{"ru":"Транспорт","lv":"Transports","en":"Vehicles"}'),
  ('jobs','{"ru":"Работа","lv":"Darbs","en":"Jobs"}'),
  ('services','{"ru":"Услуги","lv":"Pakalpojumi","en":"Services"}'),
  ('electronics','{"ru":"Электроника","lv":"Elektronika","en":"Electronics"}'),
  ('home','{"ru":"Дом и сад","lv":"Māja un dārzs","en":"Home and garden"}'),
  ('fashion','{"ru":"Одежда и обувь","lv":"Apģērbi un apavi","en":"Fashion"}'),
  ('sport','{"ru":"Спорт и отдых","lv":"Sports un atpūta","en":"Sports and outdoors"}'),
  ('free','{"ru":"Бесплатно отдам","lv":"Atdodu par brīvu","en":"Free items"}')
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS classifieds.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES mx.accounts(id),
  category text NOT NULL REFERENCES classifieds.categories(slug),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 4 AND 120),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 10 AND 5000),
  country text NOT NULL CHECK (country IN ('LV','LT','EE')),
  city text NOT NULL CHECK (length(btrim(city)) BETWEEN 2 AND 80),
  price_cents integer CHECK (price_cents >= 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','sold','archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (category <> 'free' OR price_cents = 0 AND price_cents IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS classifieds_feed_idx ON classifieds.listings(created_at DESC,id)
  WHERE status='active';
CREATE INDEX IF NOT EXISTS classifieds_filter_idx ON classifieds.listings(category,country,lower(city),price_cents)
  WHERE status='active';
CREATE INDEX IF NOT EXISTS classifieds_search_idx ON classifieds.listings
  USING gin(to_tsvector('simple'::regconfig,title || ' ' || description))
  WHERE status='active';

CREATE TABLE IF NOT EXISTS classifieds.photos (
  listing_id uuid NOT NULL REFERENCES classifieds.listings(id) ON DELETE CASCADE,
  position smallint NOT NULL CHECK (position BETWEEN 0 AND 7),
  image bytea NOT NULL CHECK(octet_length(image) BETWEEN 1 AND 180000),
  width integer NOT NULL CHECK (width BETWEEN 1 AND 2048),
  height integer NOT NULL CHECK (height BETWEEN 1 AND 2048),
  PRIMARY KEY (listing_id,position)
);

CREATE TABLE IF NOT EXISTS classifieds.favorites (
  account_id uuid NOT NULL REFERENCES mx.accounts(id),
  listing_id uuid NOT NULL REFERENCES classifieds.listings(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id,listing_id)
);
