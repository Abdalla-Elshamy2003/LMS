-- Guest onboarding has no user or tenant until finance verification and administrative approval.
CREATE TABLE platform_applications (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_ref VARCHAR(40) NOT NULL UNIQUE,
    idempotency_key_hash CHAR(64) NOT NULL UNIQUE,
    request_fingerprint CHAR(64) NOT NULL,
    account_type VARCHAR(16) NOT NULL CHECK (account_type IN ('TEACHER', 'CENTER')),
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    institution_name VARCHAR(255) NOT NULL,
    institution_type VARCHAR(120),
    expected_students VARCHAR(80),
    expected_teachers VARCHAR(80),
    message TEXT,
    plan_id BIGINT NOT NULL REFERENCES platform_plans(id),
    plan_code VARCHAR(255) NOT NULL,
    plan_name VARCHAR(255) NOT NULL,
    plan_price NUMERIC(12,2) NOT NULL CHECK (plan_price >= 0),
    plan_currency VARCHAR(3) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED',
    submitted_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE platform_application_invoices (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    application_id BIGINT NOT NULL UNIQUE REFERENCES platform_applications(id),
    amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    currency VARCHAR(3) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'UNPAID',
    issued_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_platform_application_invoice_expiry CHECK (expires_at > issued_at)
);

CREATE TABLE platform_application_events (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    application_id BIGINT NOT NULL REFERENCES platform_applications(id),
    event_type VARCHAR(64) NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_platform_application_events_application ON platform_application_events(application_id, id);

CREATE FUNCTION reject_platform_application_terms_change() RETURNS trigger AS $$
BEGIN
    IF ROW(OLD.plan_id, OLD.plan_code, OLD.plan_name, OLD.plan_price, OLD.plan_currency)
       IS DISTINCT FROM
       ROW(NEW.plan_id, NEW.plan_code, NEW.plan_name, NEW.plan_price, NEW.plan_currency) THEN
        RAISE EXCEPTION 'platform application commercial terms are immutable';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_platform_application_terms_immutable
    BEFORE UPDATE ON platform_applications
    FOR EACH ROW EXECUTE FUNCTION reject_platform_application_terms_change();

CREATE FUNCTION reject_platform_application_invoice_terms_change() RETURNS trigger AS $$
BEGIN
    IF ROW(OLD.application_id, OLD.amount, OLD.currency, OLD.issued_at, OLD.expires_at)
       IS DISTINCT FROM
       ROW(NEW.application_id, NEW.amount, NEW.currency, NEW.issued_at, NEW.expires_at) THEN
        RAISE EXCEPTION 'platform application invoice terms are immutable';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_platform_application_invoice_terms_immutable
    BEFORE UPDATE ON platform_application_invoices
    FOR EACH ROW EXECUTE FUNCTION reject_platform_application_invoice_terms_change();

CREATE FUNCTION reject_platform_application_event_change() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'platform application events are append-only';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_platform_application_events_append_only
    BEFORE UPDATE OR DELETE ON platform_application_events
    FOR EACH ROW EXECUTE FUNCTION reject_platform_application_event_change();
