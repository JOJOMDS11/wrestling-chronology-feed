-- JOJOVendas: allow explicitly free PPV/event offers.
-- Existing paid products remain unchanged; only the lower bound changes from > 0 to >= 0.
-- The application already routes zero-price offers through the free-access flow (no PIX).
BEGIN;

ALTER TABLE public.ppv_products
    DROP CONSTRAINT IF EXISTS ppv_products_price_cents_check;

ALTER TABLE public.ppv_products
    ADD CONSTRAINT ppv_products_price_cents_check
    CHECK (price_cents >= 0);

COMMIT;
