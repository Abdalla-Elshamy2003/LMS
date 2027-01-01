-- Messages leaving the platform (WhatsApp, SMS, email), queued with the event that raised them and sent after commit by
-- notification/delivery/DeliveryWorker. `notifications` keeps only what a person reads in their inbox.
CREATE TABLE notification_deliveries (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tenant_id         BIGINT      NOT NULL REFERENCES tenants(id),
    recipient_user_id BIGINT      REFERENCES users(id) ON DELETE SET NULL, -- null for a guardian without an account
    recipient_name    TEXT,
    channel           TEXT        NOT NULL CHECK (channel IN ('WHATSAPP', 'SMS', 'EMAIL', 'PUSH')),
    address           TEXT,
    title             TEXT,
    body              TEXT,
    category          TEXT        NOT NULL DEFAULT 'GENERAL',
    entity_type       TEXT,
    entity_id         BIGINT,
    status            TEXT        NOT NULL CHECK (status IN ('QUEUED', 'SENDING', 'SENT', 'FAILED', 'SKIPPED')),
    reason            TEXT        CHECK (reason IN ('NO_ADDRESS', 'CHANNEL_OFF', 'REFUSED', 'INTERRUPTED')),
    attempts          INTEGER     NOT NULL DEFAULT 0,
    next_attempt_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_deliveries_open ON notification_deliveries (next_attempt_at, id) WHERE status IN ('QUEUED', 'SENDING');
CREATE INDEX idx_deliveries_entity ON notification_deliveries (entity_type, entity_id);
CREATE INDEX idx_deliveries_tenant ON notification_deliveries (tenant_id, id DESC);

-- The inbox: one person's in-app rows, newest first.
CREATE INDEX idx_notifications_inbox ON notifications (recipient_user_id, created_at DESC, id DESC) WHERE channel = 'IN_APP';

-- Old outside-channel rows that never left were never retried; they will not be, so say so.
UPDATE notifications SET status = 'FAILED' WHERE channel <> 'IN_APP' AND status = 'PENDING';

ALTER TABLE announcements ADD COLUMN recipients INTEGER;

-- The assistant desk reads only today's sessions.
CREATE INDEX idx_sessions_tenant_start ON class_sessions (tenant_id, scheduled_start);
