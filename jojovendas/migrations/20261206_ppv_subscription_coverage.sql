-- JOJO Library / JOJOVendas: multi-scope subscriptions and event lifecycle
-- Additive migration. It keeps existing orders and entitlements unchanged.
BEGIN;

ALTER TABLE public.ppv_events
    ADD COLUMN IF NOT EXISTS event_type VARCHAR(20) NOT NULL DEFAULT 'weekly';

UPDATE public.ppv_events
SET event_type = 'ppv'
WHERE event_type = 'weekly'
  AND lower(concat_ws(' ', show_name, title)) ~ '(ppv|pay per view|premium live event|\mple\M)';

ALTER TABLE public.ppv_events
    DROP CONSTRAINT IF EXISTS ppv_events_event_type_check;
ALTER TABLE public.ppv_events
    ADD CONSTRAINT ppv_events_event_type_check
    CHECK (event_type IN ('weekly', 'ppv', 'special'));

ALTER TABLE public.ppv_products
    ADD COLUMN IF NOT EXISTS coverage_rules JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.ppv_entitlements
    ADD COLUMN IF NOT EXISTS coverage_rules JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.ppv_products
    DROP CONSTRAINT IF EXISTS ppv_products_scope_type_check;
ALTER TABLE public.ppv_products
    ADD CONSTRAINT ppv_products_scope_type_check
    CHECK (scope_type IN ('event', 'show', 'team', 'company', 'custom'));

ALTER TABLE public.ppv_entitlements
    DROP CONSTRAINT IF EXISTS ppv_entitlements_scope_type_check;
ALTER TABLE public.ppv_entitlements
    ADD CONSTRAINT ppv_entitlements_scope_type_check
    CHECK (scope_type IN ('event', 'show', 'team', 'company', 'custom'));

ALTER TABLE public.ppv_products
    DROP CONSTRAINT IF EXISTS ppv_products_coverage_rules_array_check;
ALTER TABLE public.ppv_products
    ADD CONSTRAINT ppv_products_coverage_rules_array_check
    CHECK (jsonb_typeof(coverage_rules) = 'array');

ALTER TABLE public.ppv_entitlements
    DROP CONSTRAINT IF EXISTS ppv_entitlements_coverage_rules_array_check;
ALTER TABLE public.ppv_entitlements
    ADD CONSTRAINT ppv_entitlements_coverage_rules_array_check
    CHECK (jsonb_typeof(coverage_rules) = 'array');

CREATE INDEX IF NOT EXISTS idx_ppv_products_coverage_rules
    ON public.ppv_products USING GIN (coverage_rules);
CREATE INDEX IF NOT EXISTS idx_ppv_entitlements_coverage_rules
    ON public.ppv_entitlements USING GIN (coverage_rules);

COMMENT ON COLUMN public.ppv_products.coverage_rules IS
    'Subscription selectors: company, show, event_kind, event, and exclude_event.';
COMMENT ON COLUMN public.ppv_entitlements.coverage_rules IS
    'Immutable snapshot of the subscription coverage purchased by the member.';
COMMENT ON COLUMN public.ppv_events.event_type IS
    'Classifies scheduled content as weekly, ppv, or special.';

COMMIT;
