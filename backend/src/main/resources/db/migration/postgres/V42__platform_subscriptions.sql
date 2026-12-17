-- Global catalogue; no paid plans or subscriptions are created by this migration.
CREATE TABLE platform_plans (
    id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code      VARCHAR(255) NOT NULL UNIQUE,
    name      VARCHAR(255) NOT NULL,
    price     NUMERIC(12,2) NOT NULL CHECK (price >= 0),
    currency  VARCHAR(3) NOT NULL,
    published BOOLEAN NOT NULL DEFAULT FALSE
);

-- Tenant history is intentionally many-to-one. The read service detects overlapping ACTIVE periods.
CREATE TABLE platform_subscriptions (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tenant_id     BIGINT NOT NULL REFERENCES tenants(id),
    plan_id       BIGINT NOT NULL REFERENCES platform_plans(id),
    status        VARCHAR(255) NOT NULL,
    starts_at     TIMESTAMPTZ NOT NULL,
    expires_at    TIMESTAMPTZ NOT NULL,
    grace_ends_at TIMESTAMPTZ,
    CONSTRAINT ck_platform_subscriptions_period CHECK (expires_at > starts_at)
);
CREATE INDEX idx_platform_subscriptions_tenant_started
    ON platform_subscriptions (tenant_id, starts_at DESC, id DESC);