CREATE TABLE IF NOT EXISTS public.hs_chart_cache (
  chart_key text PRIMARY KEY,
  payload jsonb NOT NULL,
  observed_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS hs_chart_cache_observed ON public.hs_chart_cache (observed_at DESC);
