-- PostgreSQL 13+. SOURCE ONLY: no adapter, scheduler, delivery, or intake activation.
-- Run under the SAME isolated owner as V44; public must not permit untrusted CREATE.
-- Provisioning is a separate, mandatory deployment operation. This migration creates
-- NO roles and grants NO runtime privileges (including privileges from default ACLs).
-- Required mutually exclusive capability roles, with restricted LOGIN members:
--   s1_receipt_intake: V44 s1_receipt_replay / s1_accept_receipt only, plus V43 reads.
--   s1_receipt_scan_worker: s1w_scan_claim, s1w_scan_heartbeat, s1w_scan_evidence,
--       s1w_scan_finish, s1w_scan_recover, s1w_worker_heartbeat.
--   s1_receipt_monitor: s1w_scanner_observe, s1w_alert_due, s1w_worker_heartbeat.
--   s1_receipt_alert_delivery: s1w_delivery_claim, s1w_delivery_heartbeat,
--       s1w_delivery_finish, s1w_delivery_recover, s1w_worker_heartbeat.
-- Grant EXECUTE on EXACT signatures at the end of this file, and schema USAGE only.
-- Never grant any other s1w_* helper, table/sequence access, owner membership, CREATE,
-- superuser, BYPASSRLS, replication, trigger disabling, or role-administration rights.
-- Dedicated login per capability; SET ROLE does not change the session identity.
-- Owners and database administrators are trusted, never runtime identities.
-- Backend MUST independently verify scanner authenticity, request/attempt binding,
-- evidence hash, engine/signature provenance, and recovery evidence before completion.
-- Storing a verification digest is an audit assertion, NOT scanner-product trust.
-- Use short READ COMMITTED transactions, one public operation per transaction, commit
-- promptly, and never hold a database transaction across a scanner/network request.
-- Lock order: jobs -> receipt episodes -> outage link -> outbox; scanner observers
-- lock a scanner advisory key -> scanner episode -> outbox, never receipt jobs.
-- Delivery locks only outbox rows; all multi-row selectors use stable ordering and
-- SKIP LOCKED. Do not compose operations in inverted order in caller transactions.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_class
        WHERE oid IN ('public.platform_payment_receipts'::regclass,
                      'public.platform_payment_receipt_scan_jobs'::regclass,
                      'public.platform_payment_receipt_events'::regclass,
                      'public.platform_payment_receipt_security_outbox'::regclass)
          AND relowner <> (SELECT oid FROM pg_catalog.pg_roles WHERE rolname=current_user)) THEN
        RAISE EXCEPTION 'V45 requires the isolated V44 object owner';
    END IF;
END;
$$;

CREATE TABLE public.platform_receipt_failure_episodes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scope TEXT NOT NULL CHECK (scope IN ('RECEIPT','SCANNER')),
    receipt_id UUID REFERENCES public.platform_payment_receipts(id) ON DELETE RESTRICT,
    scanner_identity TEXT NOT NULL CHECK (length(btrim(scanner_identity)) BETWEEN 1 AND 200),
    failure_started_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    last_failed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    failure_class TEXT NOT NULL CHECK (failure_class IN
        ('TRANSIENT_FAILURE','PERMANENT_FAILURE','INTEGRITY_FAILURE','UNKNOWN_FAILURE','LEASE_EXPIRED','INFECTED','SCANNER_UNAVAILABLE')),
    retry_exhausted_at TIMESTAMPTZ,
    infected_at TIMESTAMPTZ,
    recovered_at TIMESTAMPTZ,
    recovery_digest BYTEA CHECK (octet_length(recovery_digest)=32),
    CHECK ((scope='RECEIPT') = (receipt_id IS NOT NULL)),
    CHECK (last_failed_at >= failure_started_at),
    CHECK (retry_exhausted_at IS NULL OR retry_exhausted_at >= failure_started_at),
    CHECK (infected_at IS NULL OR (scope='RECEIPT' AND infected_at >= failure_started_at)),
    CHECK ((recovered_at IS NULL) = (recovery_digest IS NULL)),
    CHECK (recovered_at IS NULL OR recovered_at >= last_failed_at),
    UNIQUE (receipt_id,id),
    UNIQUE (id,scope,scanner_identity)
);
CREATE UNIQUE INDEX uq_s1w_receipt_open_episode ON public.platform_receipt_failure_episodes(receipt_id)
    WHERE scope='RECEIPT' AND recovered_at IS NULL;
CREATE UNIQUE INDEX uq_s1w_scanner_open_episode ON public.platform_receipt_failure_episodes(scanner_identity)
    WHERE scope='SCANNER' AND recovered_at IS NULL;
CREATE INDEX idx_s1w_episode_alert_due ON public.platform_receipt_failure_episodes(failure_started_at,id)
    WHERE recovered_at IS NULL;

-- A receipt episode can span several independently recovered scanner outages.
CREATE TABLE public.platform_receipt_outage_links (
    receipt_episode_id UUID NOT NULL,
    scanner_episode_id UUID NOT NULL,
    scanner_identity TEXT NOT NULL,
    receipt_scope TEXT NOT NULL DEFAULT 'RECEIPT' CHECK (receipt_scope='RECEIPT'),
    scanner_scope TEXT NOT NULL DEFAULT 'SCANNER' CHECK (scanner_scope='SCANNER'),
    linked_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (receipt_episode_id,scanner_episode_id),
    FOREIGN KEY (receipt_episode_id,receipt_scope,scanner_identity)
        REFERENCES public.platform_receipt_failure_episodes(id,scope,scanner_identity) ON DELETE RESTRICT,
    FOREIGN KEY (scanner_episode_id,scanner_scope,scanner_identity)
        REFERENCES public.platform_receipt_failure_episodes(id,scope,scanner_identity) ON DELETE RESTRICT
);

CREATE TABLE public.platform_receipt_worker_liveness (
    capability TEXT NOT NULL CHECK (capability IN ('SCAN','MONITOR','DELIVERY')),
    principal NAME NOT NULL,
    worker_id UUID NOT NULL,
    first_seen_at TIMESTAMPTZ NOT NULL,
    last_seen_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (capability,principal,worker_id),
    CHECK (last_seen_at >= first_seen_at)
);
CREATE INDEX idx_s1w_worker_last_seen ON public.platform_receipt_worker_liveness(last_seen_at);

CREATE TABLE public.platform_receipt_delivery_attempts (
    outbox_id UUID NOT NULL REFERENCES public.platform_payment_receipt_security_outbox(id) ON DELETE RESTRICT,
    fencing_generation BIGINT NOT NULL CHECK (fencing_generation > 0),
    attempt_number INTEGER NOT NULL CHECK (attempt_number BETWEEN 1 AND 8),
    phase TEXT NOT NULL CHECK (phase IN ('START','FINISH')),
    outcome TEXT NOT NULL CHECK (outcome IN ('STARTED','DELIVERED','TRANSIENT_FAILURE','PERMANENT_FAILURE','LEASE_EXPIRED')),
    worker_id UUID NOT NULL,
    principal NAME NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    details JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details)='object'),
    PRIMARY KEY (outbox_id,fencing_generation,phase),
    UNIQUE (outbox_id,attempt_number,phase),
    CHECK ((phase='START') = (outcome='STARTED'))
);

ALTER TABLE public.platform_payment_receipt_scan_jobs ADD COLUMN owner_principal NAME;
ALTER TABLE public.platform_payment_receipt_scan_jobs ADD CONSTRAINT fk_s1w_job_episode
    FOREIGN KEY (receipt_id,failure_episode_id)
    REFERENCES public.platform_receipt_failure_episodes(receipt_id,id) NOT VALID;
-- NOT VALID preserves any historical V44 rows; every new/updated row is checked.
ALTER TABLE public.platform_payment_receipt_scan_jobs ADD CONSTRAINT ck_s1w_scan_owner
    CHECK ((job_state='RUNNING' AND owner_id IS NOT NULL AND owner_principal IS NOT NULL AND lease_until IS NOT NULL)
        OR (job_state<>'RUNNING' AND owner_id IS NULL AND owner_principal IS NULL AND lease_until IS NULL)) NOT VALID;
ALTER TABLE public.platform_payment_receipt_scan_jobs ADD CONSTRAINT ck_s1w_scan_outcome
    CHECK ((security_status='QUARANTINED' AND job_state IN ('READY','RUNNING') AND verdict_digest IS NULL AND scanned_at IS NULL)
        OR (security_status IN ('CLEAN','INFECTED') AND job_state='DONE' AND verdict_digest IS NOT NULL
            AND scanned_at IS NOT NULL AND scanner_identity IS NOT NULL AND engine_version IS NOT NULL AND signature_version IS NOT NULL)
        OR (security_status='SCAN_FAILED' AND job_state='HALTED' AND verdict_digest IS NULL AND scanned_at IS NULL)) NOT VALID;
ALTER TABLE public.platform_payment_receipt_security_outbox ADD COLUMN owner_principal NAME;
ALTER TABLE public.platform_payment_receipt_security_outbox ADD COLUMN heartbeat_at TIMESTAMPTZ;
ALTER TABLE public.platform_payment_receipt_security_outbox ADD CONSTRAINT ck_s1w_delivery_owner
    CHECK ((delivery_state='RUNNING' AND owner_id IS NOT NULL AND owner_principal IS NOT NULL AND lease_until IS NOT NULL)
        OR (delivery_state<>'RUNNING' AND owner_id IS NULL AND owner_principal IS NULL AND lease_until IS NULL)) NOT VALID;
ALTER TABLE public.platform_payment_receipt_security_outbox ADD CONSTRAINT ck_s1w_delivery_result
    CHECK ((delivery_state='DELIVERED') = (delivered_at IS NOT NULL)) NOT VALID;
CREATE INDEX idx_s1w_scan_expired ON public.platform_payment_receipt_scan_jobs(lease_until,receipt_id) WHERE job_state='RUNNING';
CREATE INDEX idx_s1w_outbox_due ON public.platform_payment_receipt_security_outbox(next_attempt_at,id) WHERE delivery_state='READY';
CREATE INDEX idx_s1w_outbox_expired ON public.platform_payment_receipt_security_outbox(lease_until,id) WHERE delivery_state='RUNNING';
CREATE UNIQUE INDEX uq_s1w_scan_attempt_number ON public.platform_payment_receipt_events(receipt_id,attempt_number,attempt_phase)
    WHERE attempt_phase IS NOT NULL;

-- Invoker trigger: effective identity must be the table owner inside a restricted
-- definer function. No user-settable GUC, session flag, or trigger disabling bypass.
CREATE FUNCTION public.s1w_owner_guard() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp AS $$
BEGIN
    IF current_user <> pg_catalog.pg_get_userbyid((SELECT relowner FROM pg_catalog.pg_class WHERE oid=TG_RELID))
       OR TG_OP IN ('DELETE','TRUNCATE') THEN
        RAISE EXCEPTION 'Restricted S1 state operation';
    END IF;
    RETURN NEW;
END;
$$;

-- The shared V44 assertion still protects intake. Also reject column-level grants,
-- evidence reads, unsafe schema privileges, and ownership of the additive tables.
CREATE OR REPLACE FUNCTION public.s1_assert_runtime() RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp AS $$
DECLARE c RECORD; capability_count INTEGER := 0; intake BOOLEAN := FALSE;
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname=session_user
        AND (rolsuper OR rolcreaterole OR rolreplication OR rolbypassrls))
       OR pg_catalog.has_schema_privilege(session_user,'public','CREATE') THEN
        RAISE EXCEPTION 'S1 requires a restricted runtime identity and trusted public schema';
    END IF;
    FOR c IN SELECT oid,rolname FROM pg_catalog.pg_roles WHERE rolname IN
        ('s1_receipt_intake','s1_receipt_scan_worker','s1_receipt_monitor','s1_receipt_alert_delivery') LOOP
        IF pg_catalog.pg_has_role(session_user,c.oid,'MEMBER') THEN
            capability_count := capability_count+1;
            intake := intake OR c.rolname='s1_receipt_intake';
        END IF;
    END LOOP;
    IF capability_count<>1 THEN RAISE EXCEPTION 'Exactly one provisioned S1 capability is required'; END IF;
    -- Fail closed even if provisioning accidentally grants intake APIs to a worker.
    IF NOT intake AND (
        pg_catalog.has_function_privilege(session_user,
            'public.s1_receipt_replay(bigint,text,bytea,bytea,timestamp with time zone)','EXECUTE')
        OR pg_catalog.has_function_privilege(session_user,
            'public.s1_accept_receipt(bigint,text,timestamp with time zone,bytea,bytea,bytea,bytea,bytea,text,numeric,text,text,timestamp with time zone,text)',
            'EXECUTE')) THEN
        RAISE EXCEPTION 'Worker identities must not have intake authority';
    END IF;
    FOR c IN SELECT oid,relowner,relname FROM pg_catalog.pg_class
        WHERE relnamespace='public'::regnamespace AND relkind IN ('r','p')
          AND (relname IN ('platform_applications','platform_application_invoices')
               OR relname LIKE 'platform_payment_receipt%' OR relname LIKE 'platform_receipt_%') LOOP
        IF pg_catalog.pg_has_role(session_user,c.relowner,'MEMBER') THEN
            RAISE EXCEPTION 'Runtime must not own protected objects';
        END IF;
        IF c.relname LIKE 'platform%receipt%' AND
            (pg_catalog.has_table_privilege(session_user,c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
             OR pg_catalog.has_any_column_privilege(session_user,c.oid,'INSERT,UPDATE,REFERENCES')) THEN
            RAISE EXCEPTION 'Runtime has unsafe direct S1 privileges';
        END IF;
    END LOOP;
    IF pg_catalog.has_any_column_privilege(session_user,'public.platform_payment_receipts','SELECT') THEN
        RAISE EXCEPTION 'Evidence must be read through a current claim';
    END IF;
END;
$$;

CREATE FUNCTION public.s1w_authorize(p_capability TEXT) RETURNS void LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp AS $$
DECLARE required_role TEXT; r RECORD; memberships INTEGER := 0; allowed BOOLEAN := FALSE;
BEGIN
    PERFORM public.s1_assert_runtime();
    required_role := CASE p_capability WHEN 'SCAN' THEN 's1_receipt_scan_worker'
        WHEN 'MONITOR' THEN 's1_receipt_monitor' WHEN 'DELIVERY' THEN 's1_receipt_alert_delivery' END;
    FOR r IN SELECT oid,rolname FROM pg_catalog.pg_roles WHERE rolname IN
        ('s1_receipt_intake','s1_receipt_scan_worker','s1_receipt_monitor','s1_receipt_alert_delivery') LOOP
        IF pg_catalog.pg_has_role(session_user,r.oid,'MEMBER') THEN
            memberships := memberships+1;
            allowed := allowed OR r.rolname=required_role;
        END IF;
    END LOOP;
    IF required_role IS NULL OR NOT allowed OR memberships<>1 THEN
        RAISE EXCEPTION 'Exactly one provisioned S1 capability is required';
    END IF;
END;
$$;

CREATE FUNCTION public.s1w_worker_heartbeat(p_capability TEXT,p_worker UUID) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE t TIMESTAMPTZ := clock_timestamp();
BEGIN
    PERFORM public.s1w_authorize(p_capability);
    IF p_worker IS NULL THEN RAISE EXCEPTION 'Worker identity required'; END IF;
    INSERT INTO public.platform_receipt_worker_liveness(capability,principal,worker_id,first_seen_at,last_seen_at)
        VALUES (p_capability,session_user,p_worker,t,t)
        ON CONFLICT (capability,principal,worker_id) DO UPDATE
            SET last_seen_at=greatest(public.platform_receipt_worker_liveness.last_seen_at,EXCLUDED.last_seen_at);
END;
$$;

CREATE FUNCTION public.s1w_episode_guard() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp AS $$
BEGIN
    IF TG_OP='UPDATE' AND (
        ROW(NEW.id,NEW.scope,NEW.receipt_id,NEW.scanner_identity,NEW.failure_started_at)
            IS DISTINCT FROM ROW(OLD.id,OLD.scope,OLD.receipt_id,OLD.scanner_identity,OLD.failure_started_at)
        OR OLD.recovered_at IS NOT NULL OR NEW.last_failed_at<OLD.last_failed_at
        OR (OLD.retry_exhausted_at IS NOT NULL AND NEW.retry_exhausted_at IS DISTINCT FROM OLD.retry_exhausted_at)
        OR (OLD.infected_at IS NOT NULL AND NEW.infected_at IS DISTINCT FROM OLD.infected_at)) THEN
        RAISE EXCEPTION 'Failure episode identity, clock, and terminal evidence are immutable';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_s1w_episode_owner BEFORE INSERT OR UPDATE OR DELETE ON public.platform_receipt_failure_episodes
    FOR EACH ROW EXECUTE FUNCTION public.s1w_owner_guard();
CREATE TRIGGER trg_s1w_episode_guard BEFORE UPDATE ON public.platform_receipt_failure_episodes
    FOR EACH ROW EXECUTE FUNCTION public.s1w_episode_guard();
CREATE TRIGGER trg_s1w_episode_no_truncate BEFORE TRUNCATE ON public.platform_receipt_failure_episodes
    FOR EACH STATEMENT EXECUTE FUNCTION public.s1_receipt_immutable();
CREATE TRIGGER trg_s1w_link_owner BEFORE INSERT ON public.platform_receipt_outage_links
    FOR EACH ROW EXECUTE FUNCTION public.s1w_owner_guard();
CREATE TRIGGER trg_s1w_link_immutable BEFORE UPDATE OR DELETE ON public.platform_receipt_outage_links
    FOR EACH ROW EXECUTE FUNCTION public.s1_receipt_immutable();
CREATE TRIGGER trg_s1w_link_no_truncate BEFORE TRUNCATE ON public.platform_receipt_outage_links
    FOR EACH STATEMENT EXECUTE FUNCTION public.s1_receipt_immutable();
CREATE TRIGGER trg_s1w_liveness_owner BEFORE INSERT OR UPDATE OR DELETE ON public.platform_receipt_worker_liveness
    FOR EACH ROW EXECUTE FUNCTION public.s1w_owner_guard();
CREATE TRIGGER trg_s1w_liveness_no_truncate BEFORE TRUNCATE ON public.platform_receipt_worker_liveness
    FOR EACH STATEMENT EXECUTE FUNCTION public.s1_receipt_immutable();
CREATE TRIGGER trg_s1w_delivery_history_owner BEFORE INSERT ON public.platform_receipt_delivery_attempts
    FOR EACH ROW EXECUTE FUNCTION public.s1w_owner_guard();
CREATE TRIGGER trg_s1w_delivery_history_immutable BEFORE UPDATE OR DELETE ON public.platform_receipt_delivery_attempts
    FOR EACH ROW EXECUTE FUNCTION public.s1_receipt_immutable();
CREATE TRIGGER trg_s1w_delivery_history_no_truncate BEFORE TRUNCATE ON public.platform_receipt_delivery_attempts
    FOR EACH STATEMENT EXECUTE FUNCTION public.s1_receipt_immutable();
CREATE TRIGGER trg_s1w_events_owner BEFORE INSERT ON public.platform_payment_receipt_events
    FOR EACH ROW EXECUTE FUNCTION public.s1w_owner_guard();

-- Every obligation is generated from a locked durable episode. Recovery flushes
-- overdue stages BEFORE closing the episode, so monitor downtime cannot erase them.
CREATE FUNCTION public.s1w_emit_alerts(p_episode UUID) RETURNS INTEGER LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp AS $$
DECLARE e public.platform_receipt_failure_episodes%ROWTYPE; s TEXT; n INTEGER := 0; added INTEGER;
    t TIMESTAMPTZ := clock_timestamp(); stop_at TIMESTAMPTZ;
BEGIN
    SELECT * INTO STRICT e FROM public.platform_receipt_failure_episodes WHERE id=p_episode FOR UPDATE;
    stop_at := coalesce(e.recovered_at,t);
    FOREACH s IN ARRAY ARRAY['SUSTAINED_FAILURE','ESCALATED_FAILURE','INFECTION','RETRY_EXHAUSTED'] LOOP
        IF (s='SUSTAINED_FAILURE' AND stop_at>e.failure_started_at+interval '1 hour')
           OR (s='ESCALATED_FAILURE' AND stop_at>=e.failure_started_at+interval '24 hours')
           OR (s='INFECTION' AND e.infected_at IS NOT NULL)
           OR (s='RETRY_EXHAUSTED' AND e.retry_exhausted_at IS NOT NULL) THEN
            INSERT INTO public.platform_payment_receipt_security_outbox(id,incident_scope,incident_identity,episode_id,
                escalation_stage,receipt_id,scanner_identity,failure_started_at,payload)
            VALUES (gen_random_uuid(),e.scope,coalesce(e.receipt_id::text,e.scanner_identity),e.id,s,
                e.receipt_id,e.scanner_identity,e.failure_started_at,
                jsonb_build_object('scope',e.scope,'episodeId',e.id,'receiptId',e.receipt_id,
                    'scannerIdentity',e.scanner_identity,'stage',s,'failureStartedAt',e.failure_started_at,
                    'failureClass',e.failure_class,'retryExhaustedAt',e.retry_exhausted_at,'infectedAt',e.infected_at))
            ON CONFLICT (incident_scope,incident_identity,episode_id,escalation_stage) DO NOTHING;
            GET DIAGNOSTICS added = ROW_COUNT;
            n := n+added;
        END IF;
    END LOOP;
    RETURN n;
END;
$$;

CREATE FUNCTION public.s1w_receipt_failure(p_receipt UUID,p_scanner TEXT,p_class TEXT,p_exhausted BOOLEAN,p_outage UUID)
RETURNS UUID LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE e public.platform_receipt_failure_episodes%ROWTYPE; t TIMESTAMPTZ := clock_timestamp();
BEGIN
    -- Caller holds the job lock, serializing all failures for this receipt.
    SELECT * INTO e FROM public.platform_receipt_failure_episodes
        WHERE receipt_id=p_receipt AND recovered_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN
        INSERT INTO public.platform_receipt_failure_episodes(scope,receipt_id,scanner_identity,failure_started_at,last_failed_at,
            failure_class,retry_exhausted_at,infected_at)
        VALUES ('RECEIPT',p_receipt,p_scanner,t,t,p_class,CASE WHEN p_exhausted THEN t END,
            CASE WHEN p_class='INFECTED' THEN t END) RETURNING * INTO e;
    ELSE
        IF e.scanner_identity<>p_scanner THEN RAISE EXCEPTION 'Receipt episode scanner mismatch'; END IF;
        UPDATE public.platform_receipt_failure_episodes SET last_failed_at=t,failure_class=p_class,
            retry_exhausted_at=coalesce(retry_exhausted_at,CASE WHEN p_exhausted THEN t END),
            infected_at=coalesce(infected_at,CASE WHEN p_class='INFECTED' THEN t END)
            WHERE id=e.id RETURNING * INTO e;
    END IF;
    IF p_outage IS NOT NULL THEN
        IF NOT EXISTS (SELECT 1 FROM public.platform_receipt_failure_episodes
            WHERE id=p_outage AND scope='SCANNER' AND scanner_identity=p_scanner
              AND failure_started_at<=t AND (recovered_at IS NULL OR recovered_at>=e.failure_started_at)) THEN
            RAISE EXCEPTION 'Invalid scanner outage linkage';
        END IF;
        INSERT INTO public.platform_receipt_outage_links(receipt_episode_id,scanner_episode_id,scanner_identity)
            VALUES (e.id,p_outage,p_scanner) ON CONFLICT DO NOTHING;
    END IF;
    INSERT INTO public.platform_payment_receipt_events(scope,receipt_id,scanner_identity,episode_id,related_scanner_episode_id,
        event_type,actor_kind,actor_identity,details)
    VALUES ('RECEIPT',p_receipt,p_scanner,e.id,p_outage,'FAILURE_OBSERVED','WORKER',session_user,
        jsonb_build_object('classification',p_class,'retryExhausted',p_exhausted));
    PERFORM public.s1w_emit_alerts(e.id);
    RETURN e.id;
END;
$$;

-- Replace the V44 trigger function in place. This MUST be SECURITY INVOKER:
-- a definer trigger would mask a direct runtime writer's effective identity.
CREATE OR REPLACE FUNCTION public.s1_scan_foundation_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, pg_temp AS $$
DECLARE t TIMESTAMPTZ := clock_timestamp(); phase TEXT; kind TEXT;
BEGIN
    IF current_user <> pg_catalog.pg_get_userbyid((SELECT relowner FROM pg_catalog.pg_class WHERE oid=TG_RELID))
       OR TG_OP='DELETE' THEN RAISE EXCEPTION 'Restricted scan transition'; END IF;
    IF TG_OP='INSERT' THEN
        IF NEW.security_status<>'QUARANTINED' OR NEW.job_state<>'READY'
           OR NEW.fencing_generation<>0 OR NEW.attempt_count<>0
           OR NEW.owner_id IS NOT NULL OR NEW.owner_principal IS NOT NULL OR NEW.lease_until IS NOT NULL
           OR NEW.heartbeat_at IS NOT NULL OR NEW.failure_episode_id IS NOT NULL OR NEW.failure_started_at IS NOT NULL
           OR NEW.last_failed_at IS NOT NULL OR NEW.retry_exhausted_at IS NOT NULL OR NEW.scanner_identity IS NOT NULL
           OR NEW.verdict_digest IS NOT NULL OR NEW.scanned_at IS NOT NULL
           OR NEW.engine_version IS NOT NULL OR NEW.signature_version IS NOT NULL THEN
            RAISE EXCEPTION 'Invalid initial scan job';
        END IF;
        RETURN NEW;
    END IF;
    IF NEW.receipt_id IS DISTINCT FROM OLD.receipt_id OR OLD.security_status<>'QUARANTINED'
       OR OLD.job_state NOT IN ('READY','RUNNING') THEN RAISE EXCEPTION 'Scan outcome cannot be reopened'; END IF;
    IF OLD.job_state='READY' AND NEW.job_state='RUNNING' THEN
        IF OLD.due_at>t OR OLD.attempt_count>=4 OR NEW.attempt_count<>OLD.attempt_count+1
           OR NEW.fencing_generation<>OLD.fencing_generation+1 OR NEW.owner_principal IS DISTINCT FROM session_user
           OR NEW.owner_id IS NULL OR NEW.lease_until IS NULL OR NEW.lease_until<=t
           OR NEW.lease_until>t+interval '5 minutes' OR NEW.heartbeat_at IS NULL
           OR NEW.scanner_identity IS NULL OR length(btrim(NEW.scanner_identity)) NOT BETWEEN 1 AND 200
           OR (OLD.scanner_identity IS NOT NULL AND NEW.scanner_identity IS DISTINCT FROM OLD.scanner_identity)
           OR (to_jsonb(NEW)-ARRAY['job_state','attempt_count','fencing_generation','owner_id','owner_principal',
                'lease_until','heartbeat_at','scanner_identity']) IS DISTINCT FROM
              (to_jsonb(OLD)-ARRAY['job_state','attempt_count','fencing_generation','owner_id','owner_principal',
                'lease_until','heartbeat_at','scanner_identity']) THEN
            RAISE EXCEPTION 'Invalid scan claim';
        END IF;
        phase := 'START'; kind := 'SCAN_ATTEMPT_STARTED';
    ELSIF OLD.job_state='RUNNING' AND NEW.job_state='RUNNING' THEN
        IF OLD.lease_until<=t OR OLD.owner_principal IS DISTINCT FROM session_user
           OR NEW.lease_until IS NULL OR NEW.lease_until<OLD.lease_until OR NEW.lease_until>t+interval '5 minutes'
           OR NEW.heartbeat_at IS NULL OR NEW.heartbeat_at<OLD.heartbeat_at
           OR (to_jsonb(NEW)-ARRAY['lease_until','heartbeat_at']) IS DISTINCT FROM
              (to_jsonb(OLD)-ARRAY['lease_until','heartbeat_at']) THEN
            RAISE EXCEPTION 'Invalid or expired scan heartbeat';
        END IF;
    ELSIF OLD.job_state='RUNNING' AND NEW.job_state IN ('READY','DONE','HALTED') THEN
        IF NEW.attempt_count<>OLD.attempt_count OR NEW.fencing_generation<>OLD.fencing_generation
           OR NEW.scanner_identity IS DISTINCT FROM OLD.scanner_identity
           OR NEW.owner_id IS NOT NULL OR NEW.owner_principal IS NOT NULL OR NEW.lease_until IS NOT NULL
           OR NEW.heartbeat_at IS DISTINCT FROM OLD.heartbeat_at
           OR (OLD.lease_until>t AND OLD.owner_principal IS DISTINCT FROM session_user)
           OR (NEW.job_state='READY' AND (NEW.attempt_count>=4 OR NEW.due_at<t)) THEN
            RAISE EXCEPTION 'Invalid scan completion';
        END IF;
        IF OLD.lease_until<=t THEN
            IF NEW.job_state='DONE' OR NOT EXISTS (SELECT 1 FROM public.platform_receipt_failure_episodes
                WHERE id=NEW.failure_episode_id AND receipt_id=NEW.receipt_id AND failure_class='LEASE_EXPIRED') THEN
                RAISE EXCEPTION 'Expired claims can only record abandonment';
            END IF;
            kind := 'SCAN_ATTEMPT_ABANDONED';
        ELSE kind := 'SCAN_ATTEMPT_COMPLETED'; END IF;
        phase := 'FINISH';
    ELSE RAISE EXCEPTION 'Invalid scan transition'; END IF;
    IF phase IS NOT NULL THEN
        INSERT INTO public.platform_payment_receipt_events(scope,receipt_id,scanner_identity,episode_id,event_type,
            attempt_number,fencing_generation,attempt_phase,actor_kind,actor_identity,details)
        VALUES ('RECEIPT',NEW.receipt_id,NEW.scanner_identity,NEW.failure_episode_id,kind,
            NEW.attempt_count,NEW.fencing_generation,phase,'WORKER',session_user,
            jsonb_build_object('workerId',CASE WHEN phase='START' THEN NEW.owner_id ELSE OLD.owner_id END,
                'claimPrincipal',CASE WHEN phase='START' THEN NEW.owner_principal ELSE OLD.owner_principal END,
                'securityStatus',NEW.security_status,'jobState',NEW.job_state,
                'verdictDigest',encode(NEW.verdict_digest,'hex')));
    END IF;
    RETURN NEW;
END;
$$;

CREATE FUNCTION public.s1w_scan_claim(p_worker UUID,p_scanner TEXT,p_limit INTEGER,p_lease_seconds INTEGER)
RETURNS SETOF public.platform_payment_receipt_scan_jobs LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp AS $$
DECLARE j public.platform_payment_receipt_scan_jobs%ROWTYPE;
BEGIN
    PERFORM public.s1w_authorize('SCAN');
    IF p_worker IS NULL OR p_scanner IS NULL OR length(btrim(p_scanner)) NOT BETWEEN 1 AND 200
       OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100
       OR p_lease_seconds IS NULL OR p_lease_seconds NOT BETWEEN 15 AND 300 THEN
        RAISE EXCEPTION 'Invalid scan claim parameters';
    END IF;
    FOR j IN SELECT * FROM public.platform_payment_receipt_scan_jobs
        WHERE job_state='READY' AND security_status='QUARANTINED' AND due_at<=clock_timestamp()
          AND attempt_count<4 AND (scanner_identity IS NULL OR scanner_identity=p_scanner)
        ORDER BY due_at,receipt_id LIMIT p_limit FOR UPDATE SKIP LOCKED LOOP
        UPDATE public.platform_payment_receipt_scan_jobs SET job_state='RUNNING',owner_id=p_worker,
            owner_principal=session_user,lease_until=clock_timestamp()+make_interval(secs=>p_lease_seconds),
            heartbeat_at=clock_timestamp(),fencing_generation=fencing_generation+1,attempt_count=attempt_count+1,
            scanner_identity=p_scanner WHERE receipt_id=j.receipt_id RETURNING * INTO j;
        RETURN NEXT j;
    END LOOP;
    PERFORM public.s1w_worker_heartbeat('SCAN',p_worker);
END;
$$;

CREATE FUNCTION public.s1w_scan_lock(p_receipt UUID,p_worker UUID,p_generation BIGINT)
RETURNS public.platform_payment_receipt_scan_jobs LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp AS $$
DECLARE j public.platform_payment_receipt_scan_jobs%ROWTYPE;
BEGIN
    SELECT * INTO STRICT j FROM public.platform_payment_receipt_scan_jobs WHERE receipt_id=p_receipt FOR UPDATE;
    IF j.job_state<>'RUNNING' OR j.owner_id IS DISTINCT FROM p_worker
       OR j.owner_principal IS DISTINCT FROM session_user OR j.fencing_generation IS DISTINCT FROM p_generation
       OR j.lease_until<=clock_timestamp() THEN RAISE EXCEPTION 'Stale or expired scan claim'; END IF;
    RETURN j;
END;
$$;

CREATE FUNCTION public.s1w_scan_heartbeat(p_receipt UUID,p_worker UUID,p_generation BIGINT,p_lease_seconds INTEGER)
RETURNS TIMESTAMPTZ LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE j public.platform_payment_receipt_scan_jobs%ROWTYPE; deadline TIMESTAMPTZ;
BEGIN
    PERFORM public.s1w_authorize('SCAN');
    IF p_lease_seconds IS NULL OR p_lease_seconds NOT BETWEEN 15 AND 300 THEN RAISE EXCEPTION 'Invalid lease'; END IF;
    j := public.s1w_scan_lock(p_receipt,p_worker,p_generation);
    UPDATE public.platform_payment_receipt_scan_jobs
        SET lease_until=greatest(lease_until,clock_timestamp()+make_interval(secs=>p_lease_seconds)),heartbeat_at=clock_timestamp()
        WHERE receipt_id=p_receipt RETURNING lease_until INTO deadline;
    PERFORM public.s1w_worker_heartbeat('SCAN',p_worker);
    RETURN deadline;
END;
$$;

CREATE FUNCTION public.s1w_scan_evidence(p_receipt UUID,p_worker UUID,p_generation BIGINT)
RETURNS TABLE(original_image BYTEA,original_metadata BYTEA,image_sha256 BYTEA,media_type TEXT,attempt_number INTEGER)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE j public.platform_payment_receipt_scan_jobs%ROWTYPE;
BEGIN
    PERFORM public.s1w_authorize('SCAN');
    j := public.s1w_scan_lock(p_receipt,p_worker,p_generation);
    RETURN QUERY SELECT r.original_image,r.original_metadata,r.image_sha256,r.media_type,j.attempt_count
        FROM public.platform_payment_receipts r WHERE r.id=p_receipt;
    IF j.lease_until<=clock_timestamp() THEN RAISE EXCEPTION 'Evidence claim expired'; END IF;
END;
$$;

CREATE FUNCTION public.s1w_scan_finish(p_receipt UUID,p_worker UUID,p_generation BIGINT,p_outcome TEXT,
    p_verification_digest BYTEA,p_observed_hash BYTEA,p_engine TEXT,p_signatures TEXT,p_outage UUID)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE j public.platform_payment_receipt_scan_jobs%ROWTYPE; e public.platform_receipt_failure_episodes%ROWTYPE;
    episode UUID; exhausted BOOLEAN; retry BOOLEAN;
BEGIN
    PERFORM public.s1w_authorize('SCAN');
    IF p_outcome IS NULL OR p_outcome NOT IN ('CLEAN','INFECTED','TRANSIENT_FAILURE','PERMANENT_FAILURE','INTEGRITY_FAILURE','UNKNOWN_FAILURE')
       OR p_verification_digest IS NULL OR octet_length(p_verification_digest)<>32 THEN
        RAISE EXCEPTION 'Verified classified result required';
    END IF;
    j := public.s1w_scan_lock(p_receipt,p_worker,p_generation);
    IF p_outcome IN ('CLEAN','INFECTED') THEN
        IF p_observed_hash IS DISTINCT FROM (SELECT image_sha256 FROM public.platform_payment_receipts WHERE id=p_receipt)
           OR p_engine IS NULL OR length(btrim(p_engine)) NOT BETWEEN 1 AND 200
           OR p_signatures IS NULL OR length(btrim(p_signatures)) NOT BETWEEN 1 AND 200 THEN
            RAISE EXCEPTION 'Verified evidence digest and scanner provenance required';
        END IF;
        IF p_outcome='INFECTED' THEN
            episode := public.s1w_receipt_failure(p_receipt,j.scanner_identity,'INFECTED',FALSE,p_outage);
            SELECT * INTO STRICT e FROM public.platform_receipt_failure_episodes WHERE id=episode;
        ELSE
            IF p_outage IS NOT NULL THEN RAISE EXCEPTION 'A clean result cannot declare an outage'; END IF;
            episode := j.failure_episode_id;
            IF episode IS NOT NULL THEN
                PERFORM public.s1w_emit_alerts(episode);
                UPDATE public.platform_receipt_failure_episodes SET recovered_at=clock_timestamp(),recovery_digest=p_verification_digest
                    WHERE id=episode AND recovered_at IS NULL RETURNING * INTO e;
                INSERT INTO public.platform_payment_receipt_events(scope,receipt_id,scanner_identity,episode_id,event_type,actor_kind,actor_identity,details)
                VALUES ('RECEIPT',p_receipt,j.scanner_identity,episode,'RECOVERY_VERIFIED','WORKER',session_user,
                    jsonb_build_object('verificationDigest',encode(p_verification_digest,'hex')));
            END IF;
        END IF;
        -- Recheck AFTER episode/outbox writes and any lock waits; failure rolls all back.
        PERFORM public.s1w_scan_lock(p_receipt,p_worker,p_generation);
        UPDATE public.platform_payment_receipt_scan_jobs SET security_status=p_outcome,job_state='DONE',
            owner_id=NULL,owner_principal=NULL,lease_until=NULL,verdict_digest=p_verification_digest,
            engine_version=p_engine,signature_version=p_signatures,scanned_at=clock_timestamp(),
            failure_episode_id=episode,failure_started_at=e.failure_started_at,last_failed_at=e.last_failed_at,
            retry_exhausted_at=e.retry_exhausted_at WHERE receipt_id=p_receipt;
    ELSE
        exhausted := j.attempt_count>=4;
        retry := p_outcome='TRANSIENT_FAILURE' AND NOT exhausted;
        episode := public.s1w_receipt_failure(p_receipt,j.scanner_identity,p_outcome,exhausted,p_outage);
        SELECT * INTO STRICT e FROM public.platform_receipt_failure_episodes WHERE id=episode;
        PERFORM public.s1w_scan_lock(p_receipt,p_worker,p_generation);
        UPDATE public.platform_payment_receipt_scan_jobs SET job_state=CASE WHEN retry THEN 'READY' ELSE 'HALTED' END,
            security_status=CASE WHEN retry THEN 'QUARANTINED' ELSE 'SCAN_FAILED' END,
            owner_id=NULL,owner_principal=NULL,lease_until=NULL,
            due_at=clock_timestamp()+make_interval(secs=>CASE j.attempt_count WHEN 1 THEN 60 WHEN 2 THEN 300 ELSE 900 END),
            failure_episode_id=e.id,failure_started_at=e.failure_started_at,last_failed_at=e.last_failed_at,
            retry_exhausted_at=e.retry_exhausted_at WHERE receipt_id=p_receipt;
    END IF;
    INSERT INTO public.platform_payment_receipt_events(scope,receipt_id,scanner_identity,episode_id,event_type,
        actor_kind,actor_identity,attempt_number,fencing_generation,details)
    VALUES ('RECEIPT',p_receipt,j.scanner_identity,episode,'SCAN_RESULT_VERIFIED','WORKER',session_user,
        j.attempt_count,j.fencing_generation,jsonb_build_object('outcome',p_outcome,
            'verificationDigest',encode(p_verification_digest,'hex'),'observedHash',encode(p_observed_hash,'hex')));
END;
$$;

CREATE FUNCTION public.s1w_scan_recover(p_limit INTEGER) RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp AS $$
DECLARE j public.platform_payment_receipt_scan_jobs%ROWTYPE; e public.platform_receipt_failure_episodes%ROWTYPE;
    episode UUID; n INTEGER := 0;
BEGIN
    PERFORM public.s1w_authorize('SCAN');
    IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid recovery limit'; END IF;
    FOR j IN SELECT * FROM public.platform_payment_receipt_scan_jobs WHERE job_state='RUNNING' AND lease_until<=clock_timestamp()
        ORDER BY lease_until,receipt_id LIMIT p_limit FOR UPDATE SKIP LOCKED LOOP
        -- A legacy V44 claim without scanner identity cannot safely be attributed.
        IF j.scanner_identity IS NULL THEN RAISE EXCEPTION 'Legacy claim requires separately reviewed attribution'; END IF;
        episode := public.s1w_receipt_failure(j.receipt_id,j.scanner_identity,'LEASE_EXPIRED',j.attempt_count>=4,NULL);
        SELECT * INTO STRICT e FROM public.platform_receipt_failure_episodes WHERE id=episode;
        UPDATE public.platform_payment_receipt_scan_jobs SET
            job_state=CASE WHEN attempt_count<4 THEN 'READY' ELSE 'HALTED' END,
            security_status=CASE WHEN attempt_count<4 THEN 'QUARANTINED' ELSE 'SCAN_FAILED' END,
            owner_id=NULL,owner_principal=NULL,lease_until=NULL,
            due_at=clock_timestamp()+make_interval(secs=>CASE attempt_count WHEN 1 THEN 60 WHEN 2 THEN 300 ELSE 900 END),
            failure_episode_id=e.id,failure_started_at=e.failure_started_at,last_failed_at=e.last_failed_at,
            retry_exhausted_at=e.retry_exhausted_at WHERE receipt_id=j.receipt_id;
        n := n+1;
    END LOOP;
    RETURN n;
END;
$$;

-- Independent health observations; receipt success never silently closes an outage.
-- Recovery must name the observed episode and carry independently verified evidence.
CREATE FUNCTION public.s1w_scanner_observe(p_scanner TEXT,p_recovered BOOLEAN,p_episode UUID,p_evidence_digest BYTEA)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE e public.platform_receipt_failure_episodes%ROWTYPE; t TIMESTAMPTZ;
BEGIN
    PERFORM public.s1w_authorize('MONITOR');
    IF p_scanner IS NULL OR length(btrim(p_scanner)) NOT BETWEEN 1 AND 200 OR p_recovered IS NULL
       OR p_evidence_digest IS NULL OR octet_length(p_evidence_digest)<>32 THEN
        RAISE EXCEPTION 'Verified scanner observation required';
    END IF;
    -- Serializes first observations too; hash collisions only add serialization.
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('s1w/scanner/'||p_scanner,0));
    SELECT * INTO e FROM public.platform_receipt_failure_episodes
        WHERE scope='SCANNER' AND scanner_identity=p_scanner AND recovered_at IS NULL FOR UPDATE;
    t := clock_timestamp();
    IF p_recovered THEN
        IF e.id IS NULL OR p_episode IS DISTINCT FROM e.id THEN RAISE EXCEPTION 'Stale recovery episode'; END IF;
        PERFORM public.s1w_emit_alerts(e.id);
        UPDATE public.platform_receipt_failure_episodes SET recovered_at=clock_timestamp(),recovery_digest=p_evidence_digest WHERE id=e.id;
    ELSE
        IF p_episode IS NOT NULL AND p_episode IS DISTINCT FROM e.id THEN RAISE EXCEPTION 'Stale failure episode'; END IF;
        IF e.id IS NULL THEN
            INSERT INTO public.platform_receipt_failure_episodes(scope,scanner_identity,failure_started_at,last_failed_at,failure_class)
                VALUES ('SCANNER',p_scanner,t,t,'SCANNER_UNAVAILABLE') RETURNING * INTO e;
        ELSE
            UPDATE public.platform_receipt_failure_episodes SET last_failed_at=t,failure_class='SCANNER_UNAVAILABLE' WHERE id=e.id;
        END IF;
        PERFORM public.s1w_emit_alerts(e.id);
    END IF;
    INSERT INTO public.platform_payment_receipt_events(scope,scanner_identity,episode_id,event_type,actor_kind,actor_identity,details)
    VALUES ('SCANNER',p_scanner,e.id,CASE WHEN p_recovered THEN 'RECOVERY_VERIFIED' ELSE 'FAILURE_OBSERVED' END,
        'MONITOR',session_user,jsonb_build_object('verificationDigest',encode(p_evidence_digest,'hex')));
    RETURN e.id;
END;
$$;

CREATE FUNCTION public.s1w_alert_due(p_limit INTEGER) RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp AS $$
DECLARE e RECORD; n INTEGER := 0;
BEGIN
    PERFORM public.s1w_authorize('MONITOR');
    IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid monitor limit'; END IF;
    -- Filter missing obligations BEFORE limiting, so old episodes cannot starve new
    -- ones. This is monitor work selection, not notification/delivery batching.
    FOR e IN SELECT ep.id FROM public.platform_receipt_failure_episodes ep WHERE EXISTS (
        SELECT 1 FROM (VALUES ('SUSTAINED_FAILURE'),('ESCALATED_FAILURE'),('INFECTION'),('RETRY_EXHAUSTED')) AS stages(stage)
        WHERE ((stages.stage='SUSTAINED_FAILURE' AND coalesce(ep.recovered_at,clock_timestamp())>ep.failure_started_at+interval '1 hour')
            OR (stages.stage='ESCALATED_FAILURE' AND coalesce(ep.recovered_at,clock_timestamp())>=ep.failure_started_at+interval '24 hours')
            OR (stages.stage='INFECTION' AND ep.infected_at IS NOT NULL)
            OR (stages.stage='RETRY_EXHAUSTED' AND ep.retry_exhausted_at IS NOT NULL))
          AND NOT EXISTS (SELECT 1 FROM public.platform_payment_receipt_security_outbox o
            WHERE o.incident_scope=ep.scope AND o.incident_identity=coalesce(ep.receipt_id::text,ep.scanner_identity)
              AND o.episode_id=ep.id AND o.escalation_stage=stages.stage))
        ORDER BY ep.failure_started_at,ep.id LIMIT p_limit FOR UPDATE OF ep SKIP LOCKED LOOP
        n := n+public.s1w_emit_alerts(e.id);
    END LOOP;
    RETURN n;
END;
$$;

CREATE OR REPLACE FUNCTION public.s1_outbox_foundation_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, pg_temp AS $$
DECLARE t TIMESTAMPTZ := clock_timestamp(); h public.platform_receipt_delivery_attempts%ROWTYPE;
BEGIN
    IF current_user <> pg_catalog.pg_get_userbyid((SELECT relowner FROM pg_catalog.pg_class WHERE oid=TG_RELID))
       OR TG_OP='DELETE' THEN RAISE EXCEPTION 'Restricted outbox transition'; END IF;
    IF TG_OP='INSERT' THEN
        IF NEW.delivery_state<>'READY' OR NEW.attempts<>0 OR NEW.fencing_generation<>0
           OR NEW.owner_id IS NOT NULL OR NEW.owner_principal IS NOT NULL OR NEW.lease_until IS NOT NULL
           OR NEW.heartbeat_at IS NOT NULL OR NEW.delivered_at IS NOT NULL
           OR NEW.escalation_stage NOT IN ('SUSTAINED_FAILURE','ESCALATED_FAILURE','INFECTION','RETRY_EXHAUSTED')
           OR NOT EXISTS (SELECT 1 FROM public.platform_receipt_failure_episodes e WHERE e.id=NEW.episode_id
               AND e.scope=NEW.incident_scope AND e.receipt_id IS NOT DISTINCT FROM NEW.receipt_id
               AND e.scanner_identity=NEW.scanner_identity AND e.failure_started_at=NEW.failure_started_at) THEN
            RAISE EXCEPTION 'Invalid initial alert obligation';
        END IF;
        RETURN NEW;
    END IF;
    IF (to_jsonb(NEW)-ARRAY['delivery_state','attempts','next_attempt_at','owner_id','owner_principal','lease_until',
            'heartbeat_at','fencing_generation','delivered_at']) IS DISTINCT FROM
       (to_jsonb(OLD)-ARRAY['delivery_state','attempts','next_attempt_at','owner_id','owner_principal','lease_until',
            'heartbeat_at','fencing_generation','delivered_at']) THEN
        RAISE EXCEPTION 'Alert identity and payload are immutable';
    END IF;
    IF OLD.delivery_state='READY' AND NEW.delivery_state='RUNNING' THEN
        IF OLD.next_attempt_at>t OR OLD.attempts>=8 OR NEW.attempts<>OLD.attempts+1
           OR NEW.fencing_generation<>OLD.fencing_generation+1 OR NEW.owner_principal IS DISTINCT FROM session_user
           OR NEW.owner_id IS NULL OR NEW.lease_until IS NULL OR NEW.lease_until<=t OR NEW.lease_until>t+interval '5 minutes'
           OR NEW.heartbeat_at IS NULL OR NEW.next_attempt_at IS DISTINCT FROM OLD.next_attempt_at
           OR NEW.delivered_at IS NOT NULL THEN RAISE EXCEPTION 'Invalid delivery claim'; END IF;
        INSERT INTO public.platform_receipt_delivery_attempts(outbox_id,fencing_generation,attempt_number,phase,outcome,worker_id,principal)
        VALUES (NEW.id,NEW.fencing_generation,NEW.attempts,'START','STARTED',NEW.owner_id,NEW.owner_principal);
    ELSIF OLD.delivery_state='RUNNING' AND NEW.delivery_state='RUNNING' THEN
        IF OLD.lease_until<=t OR OLD.owner_principal IS DISTINCT FROM session_user
           OR NEW.lease_until IS NULL OR NEW.lease_until<OLD.lease_until OR NEW.lease_until>t+interval '5 minutes'
           OR NEW.heartbeat_at IS NULL OR NEW.heartbeat_at<OLD.heartbeat_at
           OR (to_jsonb(NEW)-ARRAY['heartbeat_at','lease_until']) IS DISTINCT FROM
              (to_jsonb(OLD)-ARRAY['heartbeat_at','lease_until']) THEN RAISE EXCEPTION 'Invalid delivery heartbeat'; END IF;
    ELSIF OLD.delivery_state='RUNNING' AND NEW.delivery_state IN ('READY','HALTED','DELIVERED') THEN
        SELECT * INTO h FROM public.platform_receipt_delivery_attempts
            WHERE outbox_id=OLD.id AND fencing_generation=OLD.fencing_generation AND phase='FINISH';
        IF h.outbox_id IS NULL OR h.worker_id IS DISTINCT FROM OLD.owner_id OR h.principal IS DISTINCT FROM OLD.owner_principal
           OR h.attempt_number<>OLD.attempts OR NEW.attempts<>OLD.attempts OR NEW.fencing_generation<>OLD.fencing_generation
           OR NEW.owner_id IS NOT NULL OR NEW.owner_principal IS NOT NULL OR NEW.lease_until IS NOT NULL
           OR NEW.heartbeat_at IS DISTINCT FROM OLD.heartbeat_at
           OR (OLD.lease_until>t AND (OLD.owner_principal IS DISTINCT FROM session_user OR h.outcome='LEASE_EXPIRED'))
           OR (OLD.lease_until<=t AND h.outcome<>'LEASE_EXPIRED')
           OR (NEW.delivery_state='DELIVERED' AND (h.outcome<>'DELIVERED' OR NEW.delivered_at IS NULL))
           OR (NEW.delivery_state<>'DELIVERED' AND (h.outcome='DELIVERED' OR NEW.delivered_at IS NOT NULL))
           OR (NEW.delivery_state='READY' AND (NEW.attempts>=8 OR h.outcome='PERMANENT_FAILURE' OR NEW.next_attempt_at<t))
           OR (NEW.delivery_state='HALTED' AND h.outcome<>'PERMANENT_FAILURE' AND NEW.attempts<8) THEN
            RAISE EXCEPTION 'Stale or inconsistent delivery completion';
        END IF;
    ELSE RAISE EXCEPTION 'Invalid or terminal delivery transition'; END IF;
    RETURN NEW;
END;
$$;
-- V44 already attaches this function to UPDATE/DELETE; add INSERT validation.
CREATE TRIGGER trg_s1w_outbox_insert BEFORE INSERT ON public.platform_payment_receipt_security_outbox
    FOR EACH ROW EXECUTE FUNCTION public.s1_outbox_foundation_guard();

-- One obligation per claim. The future sender must use outbox.id as its stable
-- provider idempotency key. Database fencing cannot guarantee exactly-once external
-- delivery after a send succeeds but its acknowledgement transaction is lost.
CREATE FUNCTION public.s1w_delivery_claim(p_worker UUID,p_lease_seconds INTEGER)
RETURNS public.platform_payment_receipt_security_outbox LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp AS $$
DECLARE o public.platform_payment_receipt_security_outbox%ROWTYPE;
BEGIN
    PERFORM public.s1w_authorize('DELIVERY');
    IF p_worker IS NULL OR p_lease_seconds IS NULL OR p_lease_seconds NOT BETWEEN 15 AND 300 THEN
        RAISE EXCEPTION 'Invalid delivery claim parameters';
    END IF;
    SELECT * INTO o FROM public.platform_payment_receipt_security_outbox
        WHERE delivery_state='READY' AND next_attempt_at<=clock_timestamp() AND attempts<8
        ORDER BY next_attempt_at,id LIMIT 1 FOR UPDATE SKIP LOCKED;
    IF FOUND THEN
        UPDATE public.platform_payment_receipt_security_outbox SET delivery_state='RUNNING',
            owner_id=p_worker,owner_principal=session_user,lease_until=clock_timestamp()+make_interval(secs=>p_lease_seconds),
            heartbeat_at=clock_timestamp(),attempts=attempts+1,fencing_generation=fencing_generation+1
            WHERE id=o.id RETURNING * INTO o;
    END IF;
    PERFORM public.s1w_worker_heartbeat('DELIVERY',p_worker);
    RETURN o;
END;
$$;

CREATE FUNCTION public.s1w_delivery_lock(p_outbox UUID,p_worker UUID,p_generation BIGINT)
RETURNS public.platform_payment_receipt_security_outbox LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp AS $$
DECLARE o public.platform_payment_receipt_security_outbox%ROWTYPE;
BEGIN
    SELECT * INTO STRICT o FROM public.platform_payment_receipt_security_outbox WHERE id=p_outbox FOR UPDATE;
    IF o.delivery_state<>'RUNNING' OR o.owner_id IS DISTINCT FROM p_worker
       OR o.owner_principal IS DISTINCT FROM session_user OR o.fencing_generation IS DISTINCT FROM p_generation
       OR o.lease_until<=clock_timestamp() THEN RAISE EXCEPTION 'Stale or expired delivery claim'; END IF;
    RETURN o;
END;
$$;

CREATE FUNCTION public.s1w_delivery_heartbeat(p_outbox UUID,p_worker UUID,p_generation BIGINT,p_lease_seconds INTEGER)
RETURNS TIMESTAMPTZ LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE o public.platform_payment_receipt_security_outbox%ROWTYPE; deadline TIMESTAMPTZ;
BEGIN
    PERFORM public.s1w_authorize('DELIVERY');
    IF p_lease_seconds IS NULL OR p_lease_seconds NOT BETWEEN 15 AND 300 THEN RAISE EXCEPTION 'Invalid lease'; END IF;
    o := public.s1w_delivery_lock(p_outbox,p_worker,p_generation);
    UPDATE public.platform_payment_receipt_security_outbox
        SET lease_until=greatest(lease_until,clock_timestamp()+make_interval(secs=>p_lease_seconds)),heartbeat_at=clock_timestamp()
        WHERE id=p_outbox RETURNING lease_until INTO deadline;
    PERFORM public.s1w_worker_heartbeat('DELIVERY',p_worker);
    RETURN deadline;
END;
$$;

CREATE FUNCTION public.s1w_delivery_finish(p_outbox UUID,p_worker UUID,p_generation BIGINT,p_outcome TEXT,p_details JSONB)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE o public.platform_payment_receipt_security_outbox%ROWTYPE; retry BOOLEAN;
BEGIN
    PERFORM public.s1w_authorize('DELIVERY');
    IF p_outcome IS NULL OR p_outcome NOT IN ('DELIVERED','TRANSIENT_FAILURE','PERMANENT_FAILURE')
       OR p_details IS NULL OR jsonb_typeof(p_details)<>'object' OR octet_length(p_details::text)>8192 THEN
        RAISE EXCEPTION 'Invalid delivery completion';
    END IF;
    o := public.s1w_delivery_lock(p_outbox,p_worker,p_generation);
    INSERT INTO public.platform_receipt_delivery_attempts(outbox_id,fencing_generation,attempt_number,phase,outcome,worker_id,principal,details)
        VALUES (o.id,o.fencing_generation,o.attempts,'FINISH',p_outcome,p_worker,session_user,p_details);
    retry := p_outcome='TRANSIENT_FAILURE' AND o.attempts<8;
    PERFORM public.s1w_delivery_lock(p_outbox,p_worker,p_generation);
    UPDATE public.platform_payment_receipt_security_outbox
        SET delivery_state=CASE WHEN p_outcome='DELIVERED' THEN 'DELIVERED' WHEN retry THEN 'READY' ELSE 'HALTED' END,
            owner_id=NULL,owner_principal=NULL,lease_until=NULL,
            delivered_at=CASE WHEN p_outcome='DELIVERED' THEN clock_timestamp() END,
            next_attempt_at=clock_timestamp()+make_interval(secs=>least(3600,30*(2^least(o.attempts-1,7))::integer))
        WHERE id=p_outbox;
    -- HALTED obligations remain durable, visible, and unacknowledged. No automatic
    -- reopening or deletion; remediation requires separately authorized operations.
END;
$$;

CREATE FUNCTION public.s1w_delivery_recover() RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp AS $$
DECLARE o public.platform_payment_receipt_security_outbox%ROWTYPE;
BEGIN
    PERFORM public.s1w_authorize('DELIVERY');
    SELECT * INTO o FROM public.platform_payment_receipt_security_outbox
        WHERE delivery_state='RUNNING' AND lease_until<=clock_timestamp()
        ORDER BY lease_until,id LIMIT 1 FOR UPDATE SKIP LOCKED;
    IF NOT FOUND THEN RETURN NULL; END IF;
    IF o.owner_principal IS NULL THEN RAISE EXCEPTION 'Legacy delivery claim requires separately reviewed attribution'; END IF;
    INSERT INTO public.platform_receipt_delivery_attempts(outbox_id,fencing_generation,attempt_number,phase,outcome,worker_id,principal,details)
        VALUES (o.id,o.fencing_generation,o.attempts,'FINISH','LEASE_EXPIRED',o.owner_id,o.owner_principal,
            jsonb_build_object('recoveredBy',session_user));
    UPDATE public.platform_payment_receipt_security_outbox
        SET delivery_state=CASE WHEN attempts<8 THEN 'READY' ELSE 'HALTED' END,
            owner_id=NULL,owner_principal=NULL,lease_until=NULL,
            next_attempt_at=clock_timestamp()+make_interval(secs=>least(3600,30*(2^least(o.attempts-1,7))::integer))
        WHERE id=o.id;
    RETURN o.id;
END;
$$;

-- Explicit public revocations also document the exact external API signatures.
REVOKE ALL ON FUNCTION public.s1w_scan_claim(UUID,TEXT,INTEGER,INTEGER),
    public.s1w_scan_heartbeat(UUID,UUID,BIGINT,INTEGER),public.s1w_scan_evidence(UUID,UUID,BIGINT),
    public.s1w_scan_finish(UUID,UUID,BIGINT,TEXT,BYTEA,BYTEA,TEXT,TEXT,UUID),public.s1w_scan_recover(INTEGER),
    public.s1w_worker_heartbeat(TEXT,UUID),public.s1w_scanner_observe(TEXT,BOOLEAN,UUID,BYTEA),public.s1w_alert_due(INTEGER),
    public.s1w_delivery_claim(UUID,INTEGER),public.s1w_delivery_heartbeat(UUID,UUID,BIGINT,INTEGER),
    public.s1w_delivery_finish(UUID,UUID,BIGINT,TEXT,JSONB),public.s1w_delivery_recover(),
    public.s1_scan_foundation_guard(),public.s1_outbox_foundation_guard(),public.s1_assert_runtime() FROM PUBLIC;

-- Strip all non-owner ACLs from NEW functions/tables, including permissions inherited
-- from ALTER DEFAULT PRIVILEGES. Helpers remain callable only by their owner.
-- Existing intake EXECUTE grants remain unchanged; provisioning must enforce the
-- dedicated intake capability and must not grant intake APIs to worker identities.
DO $$
DECLARE f RECORD; a RECORD; obj RECORD; grantee_name TEXT;
BEGIN
    FOR f IN SELECT p.oid,p.proowner,p.proacl FROM pg_catalog.pg_proc p
        WHERE p.pronamespace='public'::regnamespace AND p.proname LIKE 's1w\_%' ESCAPE '\' LOOP
        FOR a IN SELECT DISTINCT grantee FROM pg_catalog.aclexplode(coalesce(f.proacl,pg_catalog.acldefault('f',f.proowner)))
            WHERE grantee<>f.proowner LOOP
            grantee_name := CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE quote_ident(pg_catalog.pg_get_userbyid(a.grantee)) END;
            EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %s',f.oid::regprocedure,grantee_name);
        END LOOP;
    END LOOP;
    FOR obj IN SELECT c.oid,c.relowner,c.relacl FROM pg_catalog.pg_class c
        WHERE c.oid IN ('public.platform_receipt_failure_episodes'::regclass,'public.platform_receipt_outage_links'::regclass,
            'public.platform_receipt_worker_liveness'::regclass,'public.platform_receipt_delivery_attempts'::regclass) LOOP
        FOR a IN SELECT DISTINCT grantee FROM pg_catalog.aclexplode(coalesce(obj.relacl,pg_catalog.acldefault('r',obj.relowner)))
            WHERE grantee<>obj.relowner LOOP
            grantee_name := CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE quote_ident(pg_catalog.pg_get_userbyid(a.grantee)) END;
            EXECUTE format('REVOKE ALL ON TABLE %s FROM %s',obj.oid::regclass,grantee_name);
        END LOOP;
    END LOOP;
END;
$$;
REVOKE ALL ON public.platform_payment_receipts,public.platform_payment_receipt_intake_state,
    public.platform_payment_receipt_scan_jobs,public.platform_payment_receipt_events,
    public.platform_payment_receipt_security_outbox FROM PUBLIC;
REVOKE ALL ON SEQUENCE public.platform_payment_receipt_events_id_seq FROM PUBLIC;
-- No grants, role creation, evidence updates, parent invoice/application updates,
-- historical event rewrites, trigger disabling, or external delivery occur here.
