-- Requires PostgreSQL 13+ (built-in SHA-256 and UUID generation).
-- S1-A SOURCE ONLY. No roles are provisioned and no runtime grants are inferred.
-- V42/V43 remain unchanged. New receipt intake is independently closed in Java.
-- Required deployment contract (SEPARATELY AUTHORIZED):
-- * A migration/NOLOGIN owner owns these objects; runtime identities are not owners,
--   superusers, members of owner roles, or able to disable triggers/change replication settings.
-- * Revoke CREATE in public from untrusted roles; runtime must not own the V43 parent tables.
-- * Intake role: SELECT on required V43 identity/invoice columns and EXECUTE ONLY on
--   s1_receipt_replay and s1_accept_receipt (exact signatures below).
-- * No direct INSERT/UPDATE/DELETE/TRUNCATE or unrestricted evidence SELECT on S1 tables.
-- * No worker/alert grants in S1-A. Later workers require separately reviewed restricted
--   claim/heartbeat/verdict functions; no function here can mark evidence CLEAN.
-- * Function EXECUTE is revoked from PUBLIC. Do not run the app as this migration owner.

CREATE TABLE platform_payment_receipt_intake_state (
    invoice_id BIGINT PRIMARY KEY REFERENCES platform_application_invoices(id) ON DELETE RESTRICT,
    accepted_count INTEGER NOT NULL DEFAULT 0 CHECK (accepted_count BETWEEN 0 AND 5),
    accepted_image_bytes BIGINT NOT NULL DEFAULT 0 CHECK (accepted_image_bytes BETWEEN 0 AND 15000000),
    intake_suspended BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE platform_payment_receipts (
    id UUID PRIMARY KEY,
    invoice_id BIGINT NOT NULL REFERENCES platform_application_invoices(id) ON DELETE RESTRICT,
    idempotency_key_hash BYTEA NOT NULL CHECK (octet_length(idempotency_key_hash) = 32),
    request_fingerprint BYTEA NOT NULL CHECK (octet_length(request_fingerprint) = 32),
    fingerprint_version TEXT NOT NULL DEFAULT 'S1_V1' CHECK (fingerprint_version = 'S1_V1'),
    original_image BYTEA NOT NULL CHECK (octet_length(original_image) BETWEEN 1 AND 3000000),
    original_metadata BYTEA NOT NULL CHECK (octet_length(original_metadata) BETWEEN 1 AND 8192),
    image_bytes INTEGER GENERATED ALWAYS AS (octet_length(original_image)) STORED,
    image_sha256 BYTEA NOT NULL CHECK (octet_length(image_sha256) = 32),
    media_type TEXT NOT NULL CHECK (media_type IN ('image/png','image/jpeg')),
    payment_method TEXT NOT NULL DEFAULT 'INSTAPAY' CHECK (payment_method = 'INSTAPAY'),
    declared_amount NUMERIC(12,2) NOT NULL CHECK (declared_amount > 0),
    declared_currency TEXT NOT NULL CHECK (declared_currency ~ '^[A-Z]{3}$'),
    transfer_reference TEXT CHECK (length(transfer_reference) BETWEEN 1 AND 120),
    transfer_timestamp TIMESTAMPTZ,
    sender_information TEXT CHECK (length(sender_information) BETWEEN 1 AND 255),
    accepted_at TIMESTAMPTZ NOT NULL,
    review_flags TEXT[] NOT NULL,
    accepted_response TEXT NOT NULL,
    UNIQUE (invoice_id, idempotency_key_hash),
    CHECK (review_flags <@ ARRAY['AMOUNT_MISMATCH','CURRENCY_MISMATCH',
        'TRANSFER_REFERENCE_MISSING','TRANSFER_REFERENCE_DUPLICATE_SUSPECTED','EVIDENCE_DUPLICATE_SUSPECTED']::TEXT[])
);
CREATE INDEX idx_platform_receipts_image ON platform_payment_receipts(invoice_id, image_sha256);
CREATE INDEX idx_platform_receipts_reference ON platform_payment_receipts(invoice_id, transfer_reference);

CREATE TABLE platform_payment_receipt_scan_jobs (
    receipt_id UUID PRIMARY KEY REFERENCES platform_payment_receipts(id) ON DELETE RESTRICT,
    security_status TEXT NOT NULL DEFAULT 'QUARANTINED'
        CHECK (security_status IN ('QUARANTINED','CLEAN','INFECTED','SCAN_FAILED')),
    job_state TEXT NOT NULL DEFAULT 'READY' CHECK (job_state IN ('READY','RUNNING','HALTED','DONE')),
    due_at TIMESTAMPTZ NOT NULL,
    attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    fencing_generation BIGINT NOT NULL DEFAULT 0 CHECK (fencing_generation >= 0),
    owner_id UUID,
    lease_until TIMESTAMPTZ,
    heartbeat_at TIMESTAMPTZ,
    failure_episode_id UUID,
    failure_started_at TIMESTAMPTZ,
    last_failed_at TIMESTAMPTZ,
    retry_exhausted_at TIMESTAMPTZ,
    scanner_identity TEXT,
    verdict_digest BYTEA CHECK (verdict_digest IS NULL OR octet_length(verdict_digest) = 32),
    engine_version TEXT,
    signature_version TEXT,
    scanned_at TIMESTAMPTZ,
    CHECK ((job_state = 'RUNNING') = (owner_id IS NOT NULL AND lease_until IS NOT NULL)),
    CHECK ((failure_episode_id IS NULL) = (failure_started_at IS NULL)),
    CHECK (last_failed_at IS NULL OR (failure_started_at IS NOT NULL AND last_failed_at >= failure_started_at))
);
CREATE INDEX idx_platform_receipt_scan_due ON platform_payment_receipt_scan_jobs(job_state, due_at);
ALTER TABLE platform_payment_receipts ADD CONSTRAINT fk_receipt_requires_scan_job
    FOREIGN KEY (id) REFERENCES platform_payment_receipt_scan_jobs(receipt_id)
    DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE platform_payment_receipt_events (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    scope TEXT NOT NULL CHECK (scope IN ('RECEIPT','SCANNER')),
    receipt_id UUID REFERENCES platform_payment_receipts(id) ON DELETE RESTRICT,
    scanner_identity TEXT,
    episode_id UUID,
    related_scanner_episode_id UUID,
    event_type TEXT NOT NULL,
    attempt_number INTEGER,
    fencing_generation BIGINT,
    attempt_phase TEXT CHECK (attempt_phase IN ('START','FINISH')),
    actor_kind TEXT NOT NULL CHECK (actor_kind IN ('APPLICATION','WORKER','MONITOR')),
    actor_identity TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    details JSONB NOT NULL DEFAULT '{}'::JSONB CHECK (jsonb_typeof(details) = 'object'),
    CHECK ((scope = 'RECEIPT' AND receipt_id IS NOT NULL) OR
           (scope = 'SCANNER' AND receipt_id IS NULL AND scanner_identity IS NOT NULL AND episode_id IS NOT NULL)),
    CHECK (attempt_phase IS NULL OR (scope = 'RECEIPT' AND attempt_number > 0 AND fencing_generation > 0))
);
CREATE UNIQUE INDEX uq_receipt_attempt_phase ON platform_payment_receipt_events(receipt_id, fencing_generation, attempt_phase)
    WHERE attempt_phase IS NOT NULL;
CREATE UNIQUE INDEX uq_receipt_acceptance_event ON platform_payment_receipt_events(receipt_id)
    WHERE event_type = 'RECEIPT_ACCEPTED';
CREATE INDEX idx_receipt_event_episode ON platform_payment_receipt_events(scope, episode_id, occurred_at);

CREATE TABLE platform_payment_receipt_security_outbox (
    id UUID PRIMARY KEY,
    incident_scope TEXT NOT NULL CHECK (incident_scope IN ('RECEIPT','SCANNER')),
    incident_identity TEXT NOT NULL,
    episode_id UUID NOT NULL,
    escalation_stage TEXT NOT NULL,
    receipt_id UUID REFERENCES platform_payment_receipts(id) ON DELETE RESTRICT,
    scanner_identity TEXT,
    failure_started_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    payload JSONB NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
    delivery_state TEXT NOT NULL DEFAULT 'READY' CHECK (delivery_state IN ('READY','RUNNING','DELIVERED','HALTED')),
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    owner_id UUID,
    lease_until TIMESTAMPTZ,
    fencing_generation BIGINT NOT NULL DEFAULT 0 CHECK (fencing_generation >= 0),
    delivered_at TIMESTAMPTZ,
    UNIQUE (incident_scope, incident_identity, episode_id, escalation_stage),
    CHECK ((incident_scope = 'RECEIPT' AND receipt_id IS NOT NULL AND incident_identity = receipt_id::TEXT) OR
           (incident_scope = 'SCANNER' AND receipt_id IS NULL AND scanner_identity IS NOT NULL AND incident_identity = scanner_identity)),
    CHECK ((delivery_state = 'RUNNING') = (owner_id IS NOT NULL AND lease_until IS NOT NULL))
);
-- D22-AGG: receipt and scanner episodes are independent. failure_started_at is NOT
-- receipt age, last attempt time, restart time, acknowledgement time, or delivery time.
-- Preserve scoped obligations; future delivery batching must retain every alert identity.
-- No monitors, retry policy, alert dispatch, or scanner adapter are activated here.

CREATE FUNCTION s1_receipt_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
    RAISE EXCEPTION 'S1 evidence/history is immutable';
END;
$$;
CREATE TRIGGER trg_s1_receipt_immutable BEFORE UPDATE OR DELETE ON platform_payment_receipts
    FOR EACH ROW EXECUTE FUNCTION s1_receipt_immutable();
CREATE TRIGGER trg_s1_events_immutable BEFORE UPDATE OR DELETE ON platform_payment_receipt_events
    FOR EACH ROW EXECUTE FUNCTION s1_receipt_immutable();
CREATE TRIGGER trg_s1_receipt_no_truncate BEFORE TRUNCATE ON platform_payment_receipts
    FOR EACH STATEMENT EXECUTE FUNCTION s1_receipt_immutable();
CREATE TRIGGER trg_s1_events_no_truncate BEFORE TRUNCATE ON platform_payment_receipt_events
    FOR EACH STATEMENT EXECUTE FUNCTION s1_receipt_immutable();
CREATE TRIGGER trg_s1_state_no_truncate BEFORE TRUNCATE ON platform_payment_receipt_intake_state
    FOR EACH STATEMENT EXECUTE FUNCTION s1_receipt_immutable();
CREATE TRIGGER trg_s1_jobs_no_truncate BEFORE TRUNCATE ON platform_payment_receipt_scan_jobs
    FOR EACH STATEMENT EXECUTE FUNCTION s1_receipt_immutable();
CREATE TRIGGER trg_s1_outbox_no_truncate BEFORE TRUNCATE ON platform_payment_receipt_security_outbox
    FOR EACH STATEMENT EXECUTE FUNCTION s1_receipt_immutable();

CREATE FUNCTION s1_receipt_before_insert() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE a public.platform_applications%ROWTYPE; i public.platform_application_invoices%ROWTYPE; f TEXT[] := ARRAY[]::TEXT[];
BEGIN
    PERFORM public.s1_assert_runtime();
    IF NEW.image_sha256 IS DISTINCT FROM sha256(NEW.original_image) THEN RAISE EXCEPTION 'Evidence digest mismatch'; END IF;
    SELECT app.* INTO STRICT a FROM public.platform_applications app
      JOIN public.platform_application_invoices inv ON inv.application_id = app.id WHERE inv.id = NEW.invoice_id FOR UPDATE OF app;
    SELECT * INTO STRICT i FROM public.platform_application_invoices WHERE id = NEW.invoice_id FOR UPDATE;
    INSERT INTO public.platform_payment_receipt_intake_state(invoice_id) VALUES (i.id) ON CONFLICT DO NOTHING;
    PERFORM 1 FROM public.platform_payment_receipt_intake_state WHERE invoice_id = i.id FOR UPDATE;
    IF (SELECT intake_suspended FROM public.platform_payment_receipt_intake_state WHERE invoice_id = i.id) THEN
        RAISE EXCEPTION USING ERRCODE='SR411', MESSAGE='Receipt intake suspended';
    END IF;
    IF a.status <> 'SUBMITTED' OR i.status <> 'UNPAID' THEN
        RAISE EXCEPTION USING ERRCODE='SR413', MESSAGE='Receipt intake ineligible';
    END IF;
    NEW.accepted_at := clock_timestamp();
    IF NEW.accepted_at >= i.expires_at THEN RAISE EXCEPTION USING ERRCODE='SR410', MESSAGE='Invoice expired'; END IF;
    IF NEW.declared_amount <> i.amount THEN f := array_append(f, 'AMOUNT_MISMATCH'); END IF;
    IF NEW.declared_currency <> i.currency THEN f := array_append(f, 'CURRENCY_MISMATCH'); END IF;
    IF NEW.transfer_reference IS NULL THEN f := array_append(f, 'TRANSFER_REFERENCE_MISSING');
    ELSIF EXISTS (SELECT 1 FROM public.platform_payment_receipts WHERE invoice_id=i.id AND transfer_reference=NEW.transfer_reference) THEN
        f := array_append(f, 'TRANSFER_REFERENCE_DUPLICATE_SUSPECTED');
    END IF;
    IF EXISTS (SELECT 1 FROM public.platform_payment_receipts WHERE invoice_id=i.id AND image_sha256=NEW.image_sha256) THEN
        f := array_append(f, 'EVIDENCE_DUPLICATE_SUSPECTED');
    END IF;
    NEW.review_flags := f;
    NEW.accepted_response := jsonb_build_object('receiptId',NEW.id,'applicationRef',a.public_ref,'invoiceId',i.id,
        'acceptedAt',to_char(NEW.accepted_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        'submissionStatus','ACCEPTED','securityStatus','QUARANTINED','reviewFlags',to_jsonb(f))::TEXT;
    RETURN NEW;
END;
$$;
CREATE TRIGGER trg_s1_receipt_prepare BEFORE INSERT ON platform_payment_receipts
    FOR EACH ROW EXECUTE FUNCTION s1_receipt_before_insert();

CREATE FUNCTION s1_receipt_after_insert() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
    -- AFTER INSERT is intentional: ON CONFLICT DO NOTHING cannot increment these counters.
    UPDATE public.platform_payment_receipt_intake_state SET accepted_count=accepted_count+1,
        accepted_image_bytes=accepted_image_bytes+NEW.image_bytes
      WHERE invoice_id=NEW.invoice_id AND accepted_count<5 AND accepted_image_bytes+NEW.image_bytes<=15000000;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='SR412', MESSAGE='Receipt quota exceeded'; END IF;
    INSERT INTO public.platform_payment_receipt_scan_jobs(receipt_id,due_at) VALUES (NEW.id,NEW.accepted_at);
    INSERT INTO public.platform_payment_receipt_events(scope,receipt_id,event_type,actor_kind,actor_identity,occurred_at)
      SELECT 'RECEIPT',NEW.id,'RECEIPT_ACCEPTED','APPLICATION',application_id::TEXT,NEW.accepted_at
        FROM public.platform_application_invoices WHERE id=NEW.invoice_id;
    RETURN NEW;
END;
$$;
CREATE TRIGGER trg_s1_receipt_account AFTER INSERT ON platform_payment_receipts
    FOR EACH ROW EXECUTE FUNCTION s1_receipt_after_insert();

CREATE FUNCTION s1_receipt_quota_consistent() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE n BIGINT; b BIGINT; s public.platform_payment_receipt_intake_state%ROWTYPE;
BEGIN
    SELECT * INTO STRICT s FROM public.platform_payment_receipt_intake_state WHERE invoice_id=NEW.invoice_id FOR UPDATE;
    SELECT count(*),coalesce(sum(image_bytes),0) INTO n,b FROM public.platform_payment_receipts WHERE invoice_id=NEW.invoice_id;
    IF n<>s.accepted_count OR b<>s.accepted_image_bytes OR n>5 OR b>15000000 THEN
        RAISE EXCEPTION 'Receipt quota ledger mismatch';
    END IF;
    RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER trg_s1_receipt_quota_consistent AFTER INSERT ON platform_payment_receipts
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION s1_receipt_quota_consistent();
CREATE CONSTRAINT TRIGGER trg_s1_state_quota_consistent AFTER INSERT OR UPDATE ON platform_payment_receipt_intake_state
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION s1_receipt_quota_consistent();

CREATE FUNCTION s1_scan_foundation_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
    IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Scan jobs cannot be deleted'; END IF;
    -- No real scanner exists in S1-A: even an alternative write cannot publish CLEAN.
    IF NEW.security_status <> 'QUARANTINED' OR NEW.verdict_digest IS NOT NULL OR NEW.scanned_at IS NOT NULL THEN
        RAISE EXCEPTION 'Scanner verdict handling requires a separately authorized stage';
    END IF;
    IF TG_OP='INSERT' THEN
        IF NEW.job_state<>'READY' OR NEW.fencing_generation<>0 OR NEW.attempt_count<>0 THEN RAISE EXCEPTION 'Invalid initial scan job'; END IF;
    ELSE
        IF NEW.receipt_id<>OLD.receipt_id THEN RAISE EXCEPTION 'Scan ownership immutable'; END IF;
        IF NEW.fencing_generation=OLD.fencing_generation+1 AND NEW.job_state='RUNNING'
           AND (OLD.job_state='READY' OR (OLD.job_state='RUNNING' AND OLD.lease_until<=clock_timestamp()))
           AND NEW.owner_id IS NOT NULL AND NEW.lease_until>clock_timestamp()
           AND NEW.attempt_count=OLD.attempt_count+1 THEN
            IF OLD.job_state='RUNNING' THEN
                INSERT INTO public.platform_payment_receipt_events(scope,receipt_id,event_type,attempt_number,fencing_generation,attempt_phase,actor_kind,actor_identity)
                VALUES ('RECEIPT',OLD.receipt_id,'SCAN_ATTEMPT_ABANDONED',OLD.attempt_count,OLD.fencing_generation,'FINISH','WORKER',session_user);
            END IF;
            INSERT INTO public.platform_payment_receipt_events(scope,receipt_id,event_type,attempt_number,fencing_generation,attempt_phase,actor_kind,actor_identity)
            VALUES ('RECEIPT',NEW.receipt_id,'SCAN_ATTEMPT_STARTED',NEW.attempt_count,NEW.fencing_generation,'START','WORKER',session_user);
        ELSIF NEW.job_state='RUNNING' AND OLD.job_state='RUNNING' AND OLD.lease_until>clock_timestamp()
              AND NEW.owner_id=OLD.owner_id AND NEW.fencing_generation=OLD.fencing_generation
              AND NEW.attempt_count=OLD.attempt_count AND NEW.lease_until>=OLD.lease_until THEN
            NULL;
        ELSE RAISE EXCEPTION 'Invalid or stale scan lease transition'; END IF;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER trg_s1_scan_foundation BEFORE INSERT OR UPDATE OR DELETE ON platform_payment_receipt_scan_jobs
    FOR EACH ROW EXECUTE FUNCTION s1_scan_foundation_guard();

CREATE FUNCTION s1_outbox_foundation_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
    -- No dispatcher or delivery-transition API is part of S1-A.
    RAISE EXCEPTION 'Outbox delivery changes require a separately authorized stage';
END;
$$;
CREATE TRIGGER trg_s1_outbox_foundation BEFORE UPDATE OR DELETE ON platform_payment_receipt_security_outbox
    FOR EACH ROW EXECUTE FUNCTION s1_outbox_foundation_guard();

CREATE FUNCTION s1_assert_runtime() RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE c RECORD;
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname=session_user AND (rolsuper OR rolcreaterole OR rolreplication OR rolbypassrls)) THEN
        RAISE EXCEPTION 'S1 requires a restricted runtime identity';
    END IF;
    FOR c IN SELECT oid,relowner,relname FROM pg_catalog.pg_class WHERE relnamespace='public'::regnamespace
        AND relname IN ('platform_applications','platform_application_invoices','platform_payment_receipts',
        'platform_payment_receipt_intake_state','platform_payment_receipt_scan_jobs','platform_payment_receipt_events','platform_payment_receipt_security_outbox') LOOP
        IF pg_catalog.pg_has_role(session_user,c.relowner,'MEMBER') THEN RAISE EXCEPTION 'Runtime must not own protected objects'; END IF;
        IF c.relname LIKE 'platform_payment_receipt%' AND pg_catalog.has_table_privilege(session_user,c.oid,'INSERT,UPDATE,DELETE,TRUNCATE') THEN
            RAISE EXCEPTION 'Runtime has unsafe direct S1 write privileges';
        END IF;
    END LOOP;
END;
$$;

CREATE FUNCTION s1_receipt_replay(p_app BIGINT,p_ref TEXT,p_key BYTEA,p_fingerprint BYTEA,p_expiry TIMESTAMPTZ)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE r RECORD;
BEGIN
    PERFORM public.s1_assert_runtime();
    IF p_key IS NULL OR octet_length(p_key)<>32 OR p_fingerprint IS NULL OR octet_length(p_fingerprint)<>32 THEN RAISE EXCEPTION 'Invalid receipt key/fingerprint'; END IF;
    IF p_expiry IS NULL OR p_expiry<=clock_timestamp() OR NOT EXISTS(SELECT 1 FROM public.platform_applications WHERE id=p_app AND public_ref=p_ref) THEN
        RAISE EXCEPTION USING ERRCODE='SR401', MESSAGE='Application authorization required';
    END IF;
    SELECT receipt.request_fingerprint, receipt.accepted_response INTO r FROM public.platform_payment_receipts receipt JOIN public.platform_application_invoices i ON i.id=receipt.invoice_id
      WHERE i.application_id=p_app AND receipt.idempotency_key_hash=p_key;
    IF NOT FOUND THEN RETURN NULL; END IF;
    IF r.request_fingerprint<>p_fingerprint THEN RAISE EXCEPTION USING ERRCODE='SR409', MESSAGE='Idempotency conflict'; END IF;
    IF p_expiry<=clock_timestamp() THEN RAISE EXCEPTION USING ERRCODE='SR401', MESSAGE='Application authorization required'; END IF;
    RETURN r.accepted_response;
END;
$$;

CREATE FUNCTION s1_accept_receipt(p_app BIGINT,p_ref TEXT,p_expiry TIMESTAMPTZ,p_key BYTEA,p_fingerprint BYTEA,
    p_image BYTEA,p_metadata BYTEA,p_digest BYTEA,p_type TEXT,p_amount NUMERIC,p_currency TEXT,p_reference TEXT,p_transfer_time TIMESTAMPTZ,p_sender TEXT)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE inv BIGINT; previous TEXT; answer TEXT;
BEGIN
    PERFORM public.s1_assert_runtime();
    IF p_key IS NULL OR octet_length(p_key)<>32 OR p_fingerprint IS NULL OR octet_length(p_fingerprint)<>32 THEN RAISE EXCEPTION 'Invalid receipt key/fingerprint'; END IF;
    PERFORM set_config('lock_timeout','2s',true);
    PERFORM 1 FROM public.platform_applications WHERE id=p_app AND public_ref=p_ref FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='SR401', MESSAGE='Application authorization required'; END IF;
    SELECT id INTO STRICT inv FROM public.platform_application_invoices WHERE application_id=p_app FOR UPDATE;
    IF p_expiry IS NULL OR p_expiry<=clock_timestamp() THEN RAISE EXCEPTION USING ERRCODE='SR401', MESSAGE='Application authorization required'; END IF;
    previous := public.s1_receipt_replay(p_app,p_ref,p_key,p_fingerprint,p_expiry);
    IF previous IS NOT NULL THEN RETURN previous; END IF;
    IF p_amount IS NULL OR p_amount<=0 OR p_amount<>round(p_amount,2) OR p_amount>=10000000000 THEN RAISE EXCEPTION 'Invalid declared amount'; END IF;
    IF p_digest IS DISTINCT FROM sha256(p_image) THEN RAISE EXCEPTION 'Evidence digest mismatch'; END IF;
    INSERT INTO public.platform_payment_receipts(id,invoice_id,idempotency_key_hash,request_fingerprint,original_image,original_metadata,image_sha256,media_type,
        declared_amount,declared_currency,transfer_reference,transfer_timestamp,sender_information,accepted_at,review_flags,accepted_response)
    VALUES (gen_random_uuid(),inv,p_key,p_fingerprint,p_image,p_metadata,p_digest,p_type,p_amount,p_currency,p_reference,p_transfer_time,p_sender,
        clock_timestamp(),ARRAY[]::TEXT[],'') RETURNING accepted_response INTO answer;
    -- Includes time spent in insert triggers; no expired credential can commit new evidence.
    IF p_expiry<=clock_timestamp() THEN RAISE EXCEPTION USING ERRCODE='SR401', MESSAGE='Application authorization required'; END IF;
    RETURN answer;
END;
$$;

REVOKE ALL ON platform_payment_receipts,platform_payment_receipt_intake_state,platform_payment_receipt_scan_jobs,
    platform_payment_receipt_events,platform_payment_receipt_security_outbox FROM PUBLIC;
REVOKE ALL ON SEQUENCE platform_payment_receipt_events_id_seq FROM PUBLIC;
REVOKE ALL ON FUNCTION s1_receipt_immutable(),s1_receipt_before_insert(),s1_receipt_after_insert(),s1_receipt_quota_consistent(),
    s1_scan_foundation_guard(),s1_outbox_foundation_guard(),s1_assert_runtime(),
    s1_receipt_replay(BIGINT,TEXT,BYTEA,BYTEA,TIMESTAMPTZ),
    s1_accept_receipt(BIGINT,TEXT,TIMESTAMPTZ,BYTEA,BYTEA,BYTEA,BYTEA,BYTEA,TEXT,NUMERIC,TEXT,TEXT,TIMESTAMPTZ,TEXT) FROM PUBLIC;
-- No GRANT to an assumed runtime role. Separate role provisioning and isolated privilege
-- tests are mandatory. No automatic evidence/idempotency deletion or retention period.
