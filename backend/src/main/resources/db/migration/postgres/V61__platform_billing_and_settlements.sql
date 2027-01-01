-- Reviewing platform applications, the rental invoices that follow, plan changes, and the owners' sales settlements.

ALTER TABLE platform_applications
    ADD COLUMN received_amount       NUMERIC(12,2),
    ADD COLUMN payment_method        VARCHAR(32),
    ADD COLUMN payment_reference     VARCHAR(120),
    ADD COLUMN payment_received_on   DATE,
    ADD COLUMN payment_notes         TEXT,
    ADD COLUMN payment_confirmed_by  BIGINT REFERENCES users(id),
    ADD COLUMN payment_confirmed_at  TIMESTAMPTZ,
    ADD COLUMN reject_reason         VARCHAR(40),
    ADD COLUMN reject_message        TEXT,
    ADD COLUMN decided_by            BIGINT REFERENCES users(id),
    ADD COLUMN decided_at            TIMESTAMPTZ,
    ADD COLUMN provisioned_tenant_id BIGINT UNIQUE REFERENCES tenants(id);
CREATE INDEX idx_platform_applications_status ON platform_applications (status, submitted_at DESC, id DESC);

ALTER TABLE platform_subscriptions
    ADD COLUMN anchor_day   INTEGER CHECK (anchor_day BETWEEN 1 AND 31),
    -- The price agreed with an owner on a plan that is sold by quote; null = the plan's own price.
    ADD COLUMN agreed_price NUMERIC(12,2) CHECK (agreed_price > 0),
    ADD COLUMN pause_reason TEXT,
    -- A plan change that was paid for ahead of time waits here until the day its period begins.
    ADD COLUMN next_plan_id      BIGINT REFERENCES platform_plans(id),
    ADD COLUMN next_plan_from    DATE,
    ADD COLUMN next_agreed_price NUMERIC(12,2) CHECK (next_agreed_price > 0),
    -- The last «about to end / ended» notice sent, so each is sent once per period.
    ADD COLUMN last_notice VARCHAR(40),
    ADD CONSTRAINT ck_platform_subscriptions_next_plan CHECK ((next_plan_id IS NULL) = (next_plan_from IS NULL));

CREATE SEQUENCE platform_invoice_number_seq;
CREATE TABLE platform_invoices (
    id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    number                 VARCHAR(32)   NOT NULL UNIQUE,
    tenant_id              BIGINT        NOT NULL REFERENCES tenants(id),
    subscription_id        BIGINT        NOT NULL REFERENCES platform_subscriptions(id),
    application_id         BIGINT UNIQUE REFERENCES platform_applications(id),
    kind                   VARCHAR(20)   NOT NULL CHECK (kind IN ('FIRST_PAYMENT','RENEWAL')),
    plan_id                BIGINT        NOT NULL REFERENCES platform_plans(id),
    period_start           DATE          NOT NULL,
    period_end             DATE          NOT NULL,
    base_amount            NUMERIC(12,2) NOT NULL CHECK (base_amount >= 0),
    active_students        INTEGER       NOT NULL DEFAULT 0,
    extra_students         INTEGER       NOT NULL DEFAULT 0 CHECK (extra_students >= 0),
    extra_student_price    NUMERIC(12,2) NOT NULL DEFAULT 0,
    extra_students_charge  NUMERIC(12,2) NOT NULL DEFAULT 0,
    total                  NUMERIC(12,2) NOT NULL,
    bonus_days             INTEGER       NOT NULL DEFAULT 0,
    payment_method         VARCHAR(20)   NOT NULL CHECK (payment_method IN ('INSTAPAY','BANK_TRANSFER')),
    payment_state          VARCHAR(20)   NOT NULL CHECK (payment_state IN ('PENDING_REVIEW','VERIFIED','REJECTED')),
    reference              VARCHAR(120)  NOT NULL,
    claimed_amount         NUMERIC(12,2),
    received_amount        NUMERIC(12,2),
    received_on            DATE,
    notes                  TEXT,
    submitted_by           BIGINT REFERENCES users(id),
    submitted_at           TIMESTAMPTZ   NOT NULL,
    decided_by             BIGINT REFERENCES users(id),
    verified_at            TIMESTAMPTZ,
    rejected_at            TIMESTAMPTZ,
    rejection_reason       TEXT,
    CHECK (period_end > period_start),
    CHECK (total = base_amount + extra_students_charge)
);
CREATE INDEX idx_platform_invoices_tenant ON platform_invoices (tenant_id, id DESC);
CREATE INDEX idx_platform_invoices_state ON platform_invoices (payment_state, submitted_at DESC);
-- One payment under review at a time, and the 14 gift days once per owner.
CREATE UNIQUE INDEX uq_platform_invoices_pending ON platform_invoices (tenant_id) WHERE payment_state = 'PENDING_REVIEW';
CREATE UNIQUE INDEX uq_platform_invoices_bonus ON platform_invoices (tenant_id) WHERE bonus_days > 0;
-- The same transfer cannot pay for two invoices.
CREATE UNIQUE INDEX uq_platform_invoices_reference ON platform_invoices (lower(reference)) WHERE payment_state = 'VERIFIED';

CREATE TABLE platform_plan_changes (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tenant_id       BIGINT      NOT NULL REFERENCES tenants(id),
    from_plan_id    BIGINT      NOT NULL REFERENCES platform_plans(id),
    target_plan_id  BIGINT      NOT NULL REFERENCES platform_plans(id),
    agreed_price    NUMERIC(12,2) CHECK (agreed_price > 0),
    note            TEXT,
    state           VARCHAR(16) NOT NULL CHECK (state IN ('PENDING','SCHEDULED','APPROVED','REJECTED','CANCELLED')),
    decision_reason TEXT,
    requested_by    BIGINT REFERENCES users(id),
    requested_at    TIMESTAMPTZ NOT NULL,
    decided_by      BIGINT REFERENCES users(id),
    decided_at      TIMESTAMPTZ,
    applied_at      TIMESTAMPTZ
);
CREATE INDEX idx_platform_plan_changes_tenant ON platform_plan_changes (tenant_id, id DESC);
CREATE UNIQUE INDEX uq_platform_plan_changes_open ON platform_plan_changes (tenant_id) WHERE state IN ('PENDING','SCHEDULED');

-- Sales settlements: what Droos collected for an owner is read from the payments themselves; only what people decide
-- is stored here. An adjustment above zero lowers the owner's net, below zero raises it.
CREATE SEQUENCE settlement_payout_number_seq;
CREATE TABLE settlement_payouts (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    number          VARCHAR(32)   NOT NULL UNIQUE,
    tenant_id       BIGINT        NOT NULL REFERENCES tenants(id),
    period          VARCHAR(7)    NOT NULL,
    amount          NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    partial         BOOLEAN       NOT NULL DEFAULT FALSE,
    status          VARCHAR(16)   NOT NULL CHECK (status IN ('REQUESTED','TRANSFERRED','RECONCILED','DISPUTED','CANCELLED')),
    method          VARCHAR(20) CHECK (method IN ('INSTAPAY','BANK_TRANSFER')),
    reference       VARCHAR(120),
    transferred_on  DATE,
    note            TEXT,
    idempotency_key VARCHAR(64) UNIQUE,
    created_by      BIGINT REFERENCES users(id),
    created_at      TIMESTAMPTZ   NOT NULL,
    updated_by      BIGINT REFERENCES users(id),
    updated_at      TIMESTAMPTZ   NOT NULL
);
CREATE INDEX idx_settlement_payouts_tenant ON settlement_payouts (tenant_id, id DESC);
CREATE UNIQUE INDEX uq_settlement_payouts_open ON settlement_payouts (tenant_id) WHERE status = 'REQUESTED';
CREATE UNIQUE INDEX uq_settlement_payouts_reference ON settlement_payouts (lower(reference)) WHERE reference IS NOT NULL AND status <> 'CANCELLED';

CREATE TABLE settlement_adjustments (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tenant_id   BIGINT        NOT NULL REFERENCES tenants(id),
    kind        VARCHAR(16)   NOT NULL CHECK (kind IN ('ADJUSTMENT','CHARGEBACK')),
    amount      NUMERIC(12,2) NOT NULL CHECK (amount <> 0),
    description TEXT          NOT NULL,
    idempotency_key VARCHAR(64) UNIQUE,
    created_by  BIGINT REFERENCES users(id),
    created_at  TIMESTAMPTZ   NOT NULL
);
CREATE INDEX idx_settlement_adjustments_tenant ON settlement_adjustments (tenant_id, created_at);

ALTER TABLE course_purchase_orders ADD COLUMN refunded_at TIMESTAMPTZ;

-- A payment recorded by mistake is cancelled, never deleted: the row, who cancelled it and why stay on the invoice.
ALTER TABLE payments
    ADD COLUMN voided_at   TIMESTAMPTZ,
    ADD COLUMN voided_by   BIGINT REFERENCES users(id),
    ADD COLUMN void_reason TEXT;
