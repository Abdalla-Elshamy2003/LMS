-- Every Fawry code ever issued for an invoice. Renewing used to overwrite the old one, so money paid with it arrived
-- for "an unknown invoice". paid_at tells a repeated webhook from a second real payment.
CREATE TABLE payment_invoice_codes (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    invoice_id          BIGINT      NOT NULL REFERENCES payment_invoices(id),
    gateway_invoice_id  TEXT        NOT NULL,
    gateway_invoice_key TEXT        NOT NULL,
    fawry_code          TEXT,
    issued_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    paid_at             TIMESTAMPTZ
);
CREATE INDEX idx_payment_invoice_codes_gateway ON payment_invoice_codes(gateway_invoice_id);
CREATE INDEX idx_payment_invoice_codes_key ON payment_invoice_codes(gateway_invoice_key);
CREATE INDEX idx_payment_invoice_codes_invoice ON payment_invoice_codes(invoice_id);
INSERT INTO payment_invoice_codes (invoice_id, gateway_invoice_id, gateway_invoice_key, fawry_code, issued_at, paid_at)
SELECT id, gateway_invoice_id, gateway_invoice_key, fawry_code, created_at, paid_at
FROM payment_invoices WHERE gateway_invoice_id IS NOT NULL AND gateway_invoice_key IS NOT NULL;

-- The card gateway's own order number (the one its callback signs) and when its payment page stops working.
ALTER TABLE course_purchase_orders ADD COLUMN gateway_order_id TEXT;
ALTER TABLE course_purchase_orders ADD COLUMN checkout_expires_at TIMESTAMPTZ;

-- When the family was last reminded of an installment, so pressing the button twice doesn't send it twice.
ALTER TABLE installments ADD COLUMN last_reminded_at TIMESTAMPTZ;
