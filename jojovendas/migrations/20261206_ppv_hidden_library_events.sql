-- JOJO Library: global catalog show hiding (does not delete source/catalogue or history)
BEGIN;

CREATE TABLE IF NOT EXISTS public.ppv_library_hidden_catalog_events (
    event_key TEXT PRIMARY KEY,
    company VARCHAR(60) NOT NULL DEFAULT '',
    event_date DATE,
    title VARCHAR(255) NOT NULL,
    hidden_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    hidden_by TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ppv_library_hidden_catalog_events_hidden_at
    ON public.ppv_library_hidden_catalog_events (hidden_at DESC);

COMMENT ON TABLE public.ppv_library_hidden_catalog_events IS
    'Admin exclusions from the public JOJO Library catalogue. Source JSON and watch/purchase history are preserved.';

COMMIT;
