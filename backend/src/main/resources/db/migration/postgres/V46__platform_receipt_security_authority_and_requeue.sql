-- SOURCE ONLY. Transactional PostgreSQL migration; no roles, credentials, activation or backfill.
-- Requires separately provisioned, mutually exclusive NOLOGIN authority/reviewer capability roles.
-- Dedicated LOGINs, process/secret isolation, signed loaded-state attestation and bounded JVM/JSSE/
-- database time are operational prerequisites. SQL trusts the independent authority's authenticated
-- assertions; neither a worker hash nor a bearer UUID proves a genuine scan.
-- Lock order: job -> request -> authorization/review -> episodes -> outbox.
DO $$
DECLARE r RECORD;
BEGIN
    IF EXISTS (SELECT 1 FROM public.platform_payment_receipt_scan_jobs WHERE job_state='RUNNING') THEN
        RAISE EXCEPTION 'V46 requires quiescent scan jobs; resolve claims separately';
    END IF;
    FOR r IN SELECT unnest(ARRAY['s1_receipt_conclusive_authority','s1_receipt_recovery_reviewer']) AS role LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname=r.role
            AND NOT (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)) THEN
            RAISE EXCEPTION 'V46 requires separately provisioned restricted NOLOGIN roles';
        END IF;
    END LOOP;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_class WHERE oid IN
        ('public.platform_payment_receipt_scan_jobs'::regclass,'public.platform_payment_receipts'::regclass,
         'public.platform_payment_receipt_events'::regclass,'public.platform_receipt_failure_episodes'::regclass)
        AND relowner<>(SELECT oid FROM pg_catalog.pg_roles WHERE rolname=current_user)) THEN
        RAISE EXCEPTION 'V46 requires the existing isolated object owner';
    END IF;
    -- pg_has_role reports every membership for a superuser, even without any grants.
    -- Administrators are not runtime identities; s1_assert_runtime rejects them separately.
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles l WHERE l.rolcanlogin AND NOT l.rolsuper AND
        (SELECT count(*) FROM pg_catalog.pg_roles c WHERE c.rolname IN
          ('s1_receipt_intake','s1_receipt_scan_worker','s1_receipt_monitor','s1_receipt_alert_delivery',
           's1_receipt_conclusive_authority','s1_receipt_recovery_reviewer')
         AND pg_catalog.pg_has_role(l.oid,c.oid,'MEMBER'))>1) THEN
        RAISE EXCEPTION 'V46 forbids overlapping runtime capabilities';
    END IF;
END;
$$;

CREATE TABLE public.platform_receipt_authority_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_id UUID NOT NULL REFERENCES public.platform_payment_receipts(id),
    attempt_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    generation BIGINT NOT NULL CHECK (generation>0),
    attempt_number INTEGER NOT NULL CHECK (attempt_number BETWEEN 1 AND 4),
    worker_id UUID NOT NULL, worker_principal NAME NOT NULL,
    original_sha256 BYTEA NOT NULL CHECK (octet_length(original_sha256)=32),
    scanner_identity TEXT NOT NULL CHECK (length(btrim(scanner_identity)) BETWEEN 1 AND 200),
    requested_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    state TEXT NOT NULL DEFAULT 'PENDING' CHECK (state IN ('PENDING','PROCESSING','NONCONCLUSIVE','COMPLETED')),
    authority_principal NAME, authority_instance UUID,
    CHECK ((authority_principal IS NULL)=(authority_instance IS NULL)),
    CHECK ((state='PENDING')=(authority_principal IS NULL AND authority_instance IS NULL)),
    UNIQUE (receipt_id,generation)
);
CREATE TABLE public.platform_receipt_authority_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_id UUID NOT NULL REFERENCES public.platform_payment_receipts(id),
    generation BIGINT NOT NULL CHECK (generation>0),
    episode_id UUID NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('STALE_FAILURE','FRESH_HEALTH')),
    issuer NAME NOT NULL, issued_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    original_sha256 BYTEA NOT NULL CHECK (octet_length(original_sha256)=32),
    scanner_identity TEXT NOT NULL CHECK (length(btrim(scanner_identity)) BETWEEN 1 AND 200),
    published_at TIMESTAMPTZ NOT NULL, observed_at TIMESTAMPTZ NOT NULL,
    time_lower TIMESTAMPTZ NOT NULL, time_upper TIMESTAMPTZ NOT NULL,
    valid_until TIMESTAMPTZ NOT NULL,
    evidence JSONB NOT NULL CHECK (jsonb_typeof(evidence)='object' AND octet_length(evidence::text)<=16384),
    FOREIGN KEY (receipt_id,episode_id) REFERENCES public.platform_receipt_failure_episodes(receipt_id,id),
    CHECK (time_upper>=time_lower AND time_upper-time_lower<=interval '5 seconds')
);
CREATE TABLE public.platform_receipt_conclusive_authorizations (
    id UUID PRIMARY KEY,
    request_id UUID NOT NULL UNIQUE REFERENCES public.platform_receipt_authority_requests(id),
    issuer NAME NOT NULL,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    valid_until TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    verdict TEXT NOT NULL CHECK (verdict IN ('CLEAN','INFECTED')),
    engine TEXT NOT NULL CHECK (length(btrim(engine)) BETWEEN 1 AND 200),
    signatures TEXT NOT NULL CHECK (length(btrim(signatures)) BETWEEN 1 AND 200),
    published_at TIMESTAMPTZ NOT NULL, observed_at TIMESTAMPTZ NOT NULL,
    time_lower TIMESTAMPTZ NOT NULL, time_upper TIMESTAMPTZ NOT NULL,
    definitions_sha256 BYTEA NOT NULL CHECK (octet_length(definitions_sha256)=32),
    peer_sha256 BYTEA NOT NULL CHECK (octet_length(peer_sha256)=32),
    session_sha256 BYTEA NOT NULL CHECK (octet_length(session_sha256)=32),
    loaded_before_sha256 BYTEA NOT NULL CHECK (octet_length(loaded_before_sha256)=32),
    loaded_after_sha256 BYTEA NOT NULL CHECK (octet_length(loaded_after_sha256)=32),
    transcript_sha256 BYTEA NOT NULL CHECK (octet_length(transcript_sha256)=32),
    evidence JSONB NOT NULL CHECK (jsonb_typeof(evidence)='object' AND octet_length(evidence::text)<=16384),
    CHECK (valid_until>issued_at AND valid_until<=issued_at+interval '30 seconds'),
    CHECK (time_upper>=time_lower AND time_upper-time_lower<=interval '5 seconds'),
    CHECK (consumed_at IS NULL OR consumed_at BETWEEN issued_at AND valid_until)
);
CREATE TABLE public.platform_receipt_recovery_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_id UUID NOT NULL REFERENCES public.platform_payment_receipts(id),
    generation BIGINT NOT NULL CHECK (generation>0),
    attempt_number INTEGER NOT NULL CHECK (attempt_number BETWEEN 1 AND 3),
    episode_id UUID NOT NULL,
    reviewer NAME NOT NULL, decision TEXT NOT NULL DEFAULT 'APPROVE' CHECK (decision='APPROVE'),
    review_reference TEXT NOT NULL CHECK (length(btrim(review_reference)) BETWEEN 1 AND 200),
    original_sha256 BYTEA NOT NULL CHECK (octet_length(original_sha256)=32),
    scanner_identity TEXT NOT NULL,
    expected_status TEXT NOT NULL DEFAULT 'SCAN_FAILED' CHECK (expected_status='SCAN_FAILED'),
    expected_state TEXT NOT NULL DEFAULT 'HALTED' CHECK (expected_state='HALTED'),
    stale_assessment UUID NOT NULL REFERENCES public.platform_receipt_authority_assessments(id),
    fresh_assessment UUID NOT NULL REFERENCES public.platform_receipt_authority_assessments(id),
    issued_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(), valid_until TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    FOREIGN KEY (receipt_id,episode_id) REFERENCES public.platform_receipt_failure_episodes(receipt_id,id),
    CHECK (valid_until>issued_at AND valid_until<=issued_at+interval '5 minutes'),
    CHECK (consumed_at IS NULL OR consumed_at BETWEEN issued_at AND valid_until)
);
CREATE UNIQUE INDEX uq_s1a_consumed_review ON public.platform_receipt_recovery_reviews(receipt_id,generation)
    WHERE consumed_at IS NOT NULL;
-- Nullable links preserve legacy terminal rows without asserting historical independent authority.
ALTER TABLE public.platform_payment_receipt_scan_jobs
    ADD COLUMN conclusive_authorization_id UUID REFERENCES public.platform_receipt_conclusive_authorizations(id),
    ADD COLUMN recovery_review_id UUID REFERENCES public.platform_receipt_recovery_reviews(id);
CREATE UNIQUE INDEX uq_s1a_job_authorization ON public.platform_payment_receipt_scan_jobs(conclusive_authorization_id);

CREATE FUNCTION public.s1a_audit(p_receipt UUID,p_event TEXT,p_details JSONB) RETURNS void
LANGUAGE sql SET search_path=pg_catalog,pg_temp AS $$
    INSERT INTO public.platform_payment_receipt_events(scope,receipt_id,event_type,actor_kind,actor_identity,details)
    VALUES ('RECEIPT',p_receipt,p_event,'WORKER',session_user,p_details);
$$;

CREATE FUNCTION public.s1a_binding_guard() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,pg_temp AS $$
BEGIN
    IF TG_OP<>'INSERT' THEN
        IF TG_OP<>'UPDATE' THEN RAISE EXCEPTION 'Immutable authority history'; END IF;
        IF TG_TABLE_NAME='platform_receipt_authority_requests' THEN
            IF (to_jsonb(NEW)-ARRAY['state','authority_principal','authority_instance']) IS DISTINCT FROM
               (to_jsonb(OLD)-ARRAY['state','authority_principal','authority_instance'])
               OR NOT ((OLD.state='PENDING' AND NEW.state='PROCESSING'
                        AND NEW.authority_principal=session_user AND NEW.authority_instance IS NOT NULL)
                   OR (OLD.state='PROCESSING' AND NEW.state IN ('COMPLETED','NONCONCLUSIVE')
                        AND OLD.authority_principal=session_user
                        AND NEW.authority_principal=OLD.authority_principal
                        AND NEW.authority_instance=OLD.authority_instance)) THEN
                RAISE EXCEPTION 'Invalid authority request transition';
            END IF;
        ELSIF TG_TABLE_NAME IN ('platform_receipt_conclusive_authorizations','platform_receipt_recovery_reviews') THEN
            IF (to_jsonb(NEW)-'consumed_at') IS DISTINCT FROM (to_jsonb(OLD)-'consumed_at')
                OR OLD.consumed_at IS NOT NULL OR NEW.consumed_at IS NULL THEN
                RAISE EXCEPTION 'Immutable authorization binding or replay';
            END IF;
        ELSE RAISE EXCEPTION 'Immutable independent assessment'; END IF;
    END IF;
    RETURN NEW;
END;
$$;

-- Each new API invokes the unchanged runtime safety checks after the six-role extension below.
CREATE FUNCTION public.s1a_request_lock(p_request UUID) RETURNS public.platform_receipt_authority_requests
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$
DECLARE r public.platform_receipt_authority_requests%ROWTYPE; j public.platform_payment_receipt_scan_jobs%ROWTYPE;
BEGIN
    SELECT * INTO STRICT r FROM public.platform_receipt_authority_requests WHERE id=p_request;
    SELECT * INTO STRICT j FROM public.platform_payment_receipt_scan_jobs WHERE receipt_id=r.receipt_id FOR UPDATE;
    SELECT * INTO STRICT r FROM public.platform_receipt_authority_requests WHERE id=p_request FOR UPDATE;
    IF j.job_state<>'RUNNING' OR j.security_status<>'QUARANTINED'
       OR j.owner_id IS DISTINCT FROM r.worker_id OR j.owner_principal IS DISTINCT FROM r.worker_principal
       OR j.fencing_generation<>r.generation OR j.attempt_count<>r.attempt_number
       OR j.scanner_identity IS DISTINCT FROM r.scanner_identity OR j.lease_until<=clock_timestamp()
       OR r.original_sha256 IS DISTINCT FROM (SELECT image_sha256 FROM public.platform_payment_receipts WHERE id=r.receipt_id)
       OR r.original_sha256 IS DISTINCT FROM (SELECT sha256(original_image) FROM public.platform_payment_receipts WHERE id=r.receipt_id) THEN
        RAISE EXCEPTION 'Stale or expired scan claim';
    END IF;
    RETURN r;
END;
$$;

CREATE FUNCTION public.s1w_scan_request_authority(p_receipt UUID,p_worker UUID,p_generation BIGINT) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE j public.platform_payment_receipt_scan_jobs%ROWTYPE; r public.platform_receipt_authority_requests%ROWTYPE; created UUID;
BEGIN
    PERFORM public.s1w_authorize('SCAN'); j:=public.s1w_scan_lock(p_receipt,p_worker,p_generation);
    INSERT INTO public.platform_receipt_authority_requests(receipt_id,generation,attempt_number,worker_id,worker_principal,original_sha256,scanner_identity)
    SELECT j.receipt_id,j.fencing_generation,j.attempt_count,j.owner_id,j.owner_principal,image_sha256,j.scanner_identity
        FROM public.platform_payment_receipts WHERE id=j.receipt_id
    ON CONFLICT (receipt_id,generation) DO NOTHING RETURNING id INTO created;
    SELECT * INTO STRICT r FROM public.platform_receipt_authority_requests WHERE receipt_id=p_receipt AND generation=p_generation;
    IF r.worker_id IS DISTINCT FROM p_worker OR r.worker_principal<>session_user THEN RAISE EXCEPTION 'Request identity mismatch'; END IF;
    IF created IS NOT NULL THEN
        PERFORM public.s1a_audit(r.receipt_id,'AUTHORITY_REQUESTED',jsonb_build_object('requestId',r.id,'generation',r.generation,'attemptId',r.attempt_id));
    END IF;
    RETURN r.id;
END;
$$;
CREATE FUNCTION public.s1w_scan_authority_status(p_request UUID,p_worker UUID,p_generation BIGINT) RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE r public.platform_receipt_authority_requests%ROWTYPE;
BEGIN
    PERFORM public.s1w_authorize('SCAN');
    SELECT * INTO STRICT r FROM public.platform_receipt_authority_requests WHERE id=p_request;
    IF r.worker_principal<>session_user OR r.worker_id IS DISTINCT FROM p_worker OR r.generation IS DISTINCT FROM p_generation THEN
        RAISE EXCEPTION 'Stale or expired scan claim'; END IF;
    IF r.state='COMPLETED' THEN RETURN 'COMPLETED'; END IF;
    PERFORM public.s1w_scan_lock(r.receipt_id,p_worker,p_generation);
    RETURN r.state;
END;
$$;
CREATE FUNCTION public.s1w_authority_take(p_instance UUID)
RETURNS TABLE(request_id UUID,receipt_id UUID,attempt_id UUID,worker_id UUID,worker_principal NAME,
              generation BIGINT,attempt_number INTEGER,scanner_identity TEXT,original_image BYTEA,original_sha256 TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE candidate UUID; r public.platform_receipt_authority_requests%ROWTYPE;
BEGIN
    PERFORM public.s1w_authorize('AUTHORITY'); IF p_instance IS NULL THEN RAISE EXCEPTION 'Authority instance required'; END IF;
    -- Lock the job first, never a request before its job. Expired requests are not silently recycled.
    SELECT q.id INTO candidate FROM public.platform_payment_receipt_scan_jobs j
        JOIN public.platform_receipt_authority_requests q ON q.receipt_id=j.receipt_id AND q.generation=j.fencing_generation
        WHERE q.state='PENDING' AND j.job_state='RUNNING' AND j.lease_until>clock_timestamp()
        ORDER BY q.requested_at,q.id LIMIT 1 FOR UPDATE OF j SKIP LOCKED;
    IF candidate IS NULL THEN RETURN; END IF;
    r:=public.s1a_request_lock(candidate);
    IF r.state<>'PENDING' THEN RETURN; END IF;
    UPDATE public.platform_receipt_authority_requests SET state='PROCESSING',authority_principal=session_user,authority_instance=p_instance WHERE id=r.id;
    PERFORM public.s1a_audit(r.receipt_id,'AUTHORITY_REQUEST_TAKEN',jsonb_build_object('requestId',r.id,'authorityInstance',p_instance));
    RETURN QUERY SELECT r.id,r.receipt_id,r.attempt_id,r.worker_id,r.worker_principal,r.generation,r.attempt_number,
        r.scanner_identity,p.original_image,encode(r.original_sha256,'hex') FROM public.platform_payment_receipts p WHERE p.id=r.receipt_id;
END;
$$;
CREATE FUNCTION public.s1w_authority_nonconclusive(p_request UUID) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE r public.platform_receipt_authority_requests%ROWTYPE;
BEGIN
    PERFORM public.s1w_authorize('AUTHORITY');r:=public.s1a_request_lock(p_request);
    IF r.state<>'PROCESSING' OR r.authority_principal<>session_user THEN RAISE EXCEPTION 'Authority identity mismatch'; END IF;
    UPDATE public.platform_receipt_authority_requests SET state='NONCONCLUSIVE' WHERE id=r.id;
    PERFORM public.s1a_audit(r.receipt_id,'AUTHORITY_NONCONCLUSIVE',jsonb_build_object('requestId',r.id));
END;
$$;

CREATE FUNCTION public.s1a_hash(p_value TEXT) RETURNS BYTEA LANGUAGE plpgsql IMMUTABLE
SET search_path=pg_catalog,pg_temp AS $$
BEGIN
    IF p_value IS NULL OR p_value!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid independent evidence digest'; END IF;
    RETURN decode(p_value,'hex');
END;
$$;
CREATE FUNCTION public.s1a_time(p_lower TIMESTAMPTZ,p_upper TIMESTAMPTZ) RETURNS void LANGUAGE plpgsql
SET search_path=pg_catalog,pg_temp AS $$
BEGIN
    IF (p_upper>=p_lower AND p_upper-p_lower<=interval '5 seconds'
        AND clock_timestamp() BETWEEN p_lower AND p_upper) IS NOT TRUE THEN
        RAISE EXCEPTION 'Independent UTC interval unavailable or expired'; END IF;
END;
$$;

CREATE FUNCTION public.s1w_authority_issue(p_request UUID,p_authorization UUID,p_evidence JSONB,p_until TIMESTAMPTZ) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE r public.platform_receipt_authority_requests%ROWTYPE; j public.platform_payment_receipt_scan_jobs%ROWTYPE;
    lo TIMESTAMPTZ; hi TIMESTAMPTZ; observed TIMESTAMPTZ; published TIMESTAMPTZ;
BEGIN
    PERFORM public.s1w_authorize('AUTHORITY');r:=public.s1a_request_lock(p_request);
    SELECT * INTO STRICT j FROM public.platform_payment_receipt_scan_jobs WHERE receipt_id=r.receipt_id;
    IF r.state<>'PROCESSING' OR r.authority_principal<>session_user OR p_authorization IS NULL
       OR p_until IS NULL OR p_until<=clock_timestamp() OR p_until>clock_timestamp()+interval '30 seconds'
       OR p_until>j.lease_until THEN RAISE EXCEPTION 'Invalid authority identity or validity'; END IF;
    IF (jsonb_typeof(p_evidence)='object' AND octet_length(p_evidence::text)<=16384
       AND p_evidence ?& ARRAY['receiptId','attemptId','generation','attemptNumber','workerId','workerPrincipal',
          'originalSha256','scannerIdentity','verdict','engine','signatures','publishedAt','observedAt',
          'timeLower','timeUpper','definitionsSha256','peerSha256','sessionSha256','loadedBeforeSha256',
          'loadedAfterSha256','transcriptSha256']) IS NOT TRUE THEN RAISE EXCEPTION 'Incomplete independent evidence'; END IF;
    IF ((p_evidence->>'receiptId')::uuid=r.receipt_id AND (p_evidence->>'attemptId')::uuid=r.attempt_id
       AND (p_evidence->>'generation')::bigint=r.generation AND (p_evidence->>'attemptNumber')::integer=r.attempt_number
       AND (p_evidence->>'workerId')::uuid=r.worker_id AND p_evidence->>'workerPrincipal'=r.worker_principal::text
       AND public.s1a_hash(p_evidence->>'originalSha256')=r.original_sha256
       AND p_evidence->>'scannerIdentity'=r.scanner_identity AND p_evidence->>'verdict' IN ('CLEAN','INFECTED')) IS NOT TRUE THEN
        RAISE EXCEPTION 'Independent evidence does not bind this claim'; END IF;
    lo:=(p_evidence->>'timeLower')::timestamptz;hi:=(p_evidence->>'timeUpper')::timestamptz;
    observed:=(p_evidence->>'observedAt')::timestamptz;published:=(p_evidence->>'publishedAt')::timestamptz;
    PERFORM public.s1a_time(lo,hi);
    IF (observed BETWEEN lo-interval '5 minutes' AND hi AND published>=hi-interval '24 hours'
        AND published<=lo+interval '5 minutes') IS NOT TRUE THEN RAISE EXCEPTION 'Stale independent evidence'; END IF;
    INSERT INTO public.platform_receipt_conclusive_authorizations(id,request_id,issuer,valid_until,verdict,engine,signatures,
        published_at,observed_at,time_lower,time_upper,definitions_sha256,peer_sha256,session_sha256,
        loaded_before_sha256,loaded_after_sha256,transcript_sha256,evidence)
    VALUES (p_authorization,r.id,session_user,p_until,p_evidence->>'verdict',p_evidence->>'engine',p_evidence->>'signatures',
        published,observed,lo,hi,public.s1a_hash(p_evidence->>'definitionsSha256'),public.s1a_hash(p_evidence->>'peerSha256'),
        public.s1a_hash(p_evidence->>'sessionSha256'),public.s1a_hash(p_evidence->>'loadedBeforeSha256'),
        public.s1a_hash(p_evidence->>'loadedAfterSha256'),public.s1a_hash(p_evidence->>'transcriptSha256'),p_evidence);
    PERFORM public.s1a_audit(r.receipt_id,'CONCLUSIVE_AUTHORIZATION_ISSUED',jsonb_build_object('authorizationId',p_authorization,'requestId',r.id));
    RETURN p_authorization;
END;
$$;

CREATE FUNCTION public.s1w_authority_finalize(p_authorization UUID) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE r public.platform_receipt_authority_requests%ROWTYPE; a public.platform_receipt_conclusive_authorizations%ROWTYPE;
    e public.platform_receipt_failure_episodes%ROWTYPE; episode UUID; request UUID; lease_deadline TIMESTAMPTZ;
BEGIN
    PERFORM public.s1w_authorize('AUTHORITY');
    SELECT request_id INTO STRICT request FROM public.platform_receipt_conclusive_authorizations WHERE id=p_authorization;
    r:=public.s1a_request_lock(request);
    SELECT * INTO STRICT a FROM public.platform_receipt_conclusive_authorizations WHERE id=p_authorization FOR UPDATE;
    IF r.state<>'PROCESSING' OR r.authority_principal<>session_user OR a.issuer<>session_user
       OR a.consumed_at IS NOT NULL OR a.valid_until<=clock_timestamp() THEN RAISE EXCEPTION 'Expired, foreign or replayed authorization'; END IF;
    -- No network or scanner I/O here. Revalidate the time-bound independent assertion at commit.
    PERFORM public.s1a_time(a.time_lower,a.time_upper);
    IF a.published_at<a.time_upper-interval '24 hours' OR a.published_at>a.time_lower+interval '5 minutes'
       OR a.observed_at<clock_timestamp()-interval '5 minutes' THEN RAISE EXCEPTION 'Stale independent verdict'; END IF;
    IF a.verdict='INFECTED' THEN
        episode:=public.s1w_receipt_failure(r.receipt_id,r.scanner_identity,'INFECTED',FALSE,NULL);
        SELECT * INTO STRICT e FROM public.platform_receipt_failure_episodes WHERE id=episode;
    ELSE
        SELECT failure_episode_id INTO episode FROM public.platform_payment_receipt_scan_jobs WHERE receipt_id=r.receipt_id;
        IF episode IS NOT NULL THEN
            PERFORM public.s1w_emit_alerts(episode);
            UPDATE public.platform_receipt_failure_episodes SET recovered_at=clock_timestamp(),recovery_digest=a.transcript_sha256
                WHERE id=episode AND recovered_at IS NULL RETURNING * INTO e;
            PERFORM public.s1a_audit(r.receipt_id,'RECOVERY_VERIFIED',jsonb_build_object('episodeId',episode,'authorizationId',a.id));
        END IF;
    END IF;
    PERFORM public.s1a_request_lock(r.id);PERFORM public.s1a_time(a.time_lower,a.time_upper);
    SELECT lease_until INTO STRICT lease_deadline FROM public.platform_payment_receipt_scan_jobs WHERE receipt_id=r.receipt_id;
    IF a.valid_until<=clock_timestamp() THEN RAISE EXCEPTION 'Authorization expired during finalization'; END IF;
    UPDATE public.platform_receipt_conclusive_authorizations SET consumed_at=clock_timestamp() WHERE id=a.id;
    UPDATE public.platform_payment_receipt_scan_jobs SET security_status=a.verdict,job_state='DONE',owner_id=NULL,
        owner_principal=NULL,lease_until=NULL,verdict_digest=a.transcript_sha256,engine_version=a.engine,
        signature_version=a.signatures,scanned_at=clock_timestamp(),failure_episode_id=episode,
        failure_started_at=e.failure_started_at,last_failed_at=e.last_failed_at,retry_exhausted_at=e.retry_exhausted_at,
        conclusive_authorization_id=a.id WHERE receipt_id=r.receipt_id;
    UPDATE public.platform_receipt_authority_requests SET state='COMPLETED' WHERE id=r.id;
    INSERT INTO public.platform_payment_receipt_events(scope,receipt_id,scanner_identity,episode_id,event_type,
        actor_kind,actor_identity,attempt_number,fencing_generation,details)
    VALUES ('RECEIPT',r.receipt_id,r.scanner_identity,episode,'SCAN_RESULT_VERIFIED','WORKER',session_user,
        r.attempt_number,r.generation,jsonb_build_object('authorizationId',a.id,'outcome',a.verdict,
            'verificationDigest',encode(a.transcript_sha256,'hex'),'observedHash',encode(r.original_sha256,'hex')));
    -- Any blocking audit/constraint work above must not let an expired lease commit a verdict.
    PERFORM public.s1a_time(a.time_lower,a.time_upper);
    IF clock_timestamp()>=lease_deadline OR clock_timestamp()>=a.valid_until THEN
        RAISE EXCEPTION 'Conclusive authorization or ownership expired before completion'; END IF;
END;
$$;

CREATE FUNCTION public.s1w_authority_record_assessment(p_receipt UUID,p_generation BIGINT,p_episode UUID,p_kind TEXT,p_evidence JSONB) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE j public.platform_payment_receipt_scan_jobs%ROWTYPE;e public.platform_receipt_failure_episodes%ROWTYPE;
    result UUID; lo TIMESTAMPTZ;hi TIMESTAMPTZ;observed TIMESTAMPTZ;published TIMESTAMPTZ;olo TIMESTAMPTZ;ohi TIMESTAMPTZ;
BEGIN
    PERFORM public.s1w_authorize('AUTHORITY');
    SELECT * INTO STRICT j FROM public.platform_payment_receipt_scan_jobs WHERE receipt_id=p_receipt FOR UPDATE;
    SELECT * INTO STRICT e FROM public.platform_receipt_failure_episodes WHERE id=p_episode;
    IF j.job_state<>'HALTED' OR j.security_status<>'SCAN_FAILED' OR j.fencing_generation IS DISTINCT FROM p_generation
       OR j.attempt_count>=4 OR j.failure_episode_id IS DISTINCT FROM p_episode OR e.receipt_id IS DISTINCT FROM p_receipt
       OR e.failure_class<>'UNKNOWN_FAILURE' OR e.recovered_at IS NOT NULL OR e.infected_at IS NOT NULL
       OR e.retry_exhausted_at IS NOT NULL OR p_kind IS NULL OR p_kind NOT IN ('STALE_FAILURE','FRESH_HEALTH') THEN
        RAISE EXCEPTION 'Ineligible stale-failure assessment target'; END IF;
    IF (jsonb_typeof(p_evidence)='object' AND octet_length(p_evidence::text)<=16384
        AND p_evidence->>'scannerIdentity'=j.scanner_identity
        AND public.s1a_hash(p_evidence->>'originalSha256')=(SELECT image_sha256 FROM public.platform_payment_receipts WHERE id=p_receipt)
        AND (p_evidence->>'generation')::bigint=p_generation AND (p_evidence->>'episodeId')::uuid=p_episode
        AND (p_evidence->>'receiptId')::uuid=p_receipt) IS NOT TRUE THEN RAISE EXCEPTION 'Assessment identity mismatch'; END IF;
    lo:=(p_evidence->>'timeLower')::timestamptz;hi:=(p_evidence->>'timeUpper')::timestamptz;
    observed:=(p_evidence->>'observedAt')::timestamptz;published:=(p_evidence->>'publishedAt')::timestamptz;
    PERFORM public.s1a_time(lo,hi);
    PERFORM public.s1a_hash(p_evidence->>'definitionsSha256');PERFORM public.s1a_hash(p_evidence->>'sessionSha256');
    PERFORM public.s1a_hash(p_evidence->>'attestationSha256');
    IF p_kind='STALE_FAILURE' THEN
        olo:=(p_evidence->>'observationLower')::timestamptz;ohi:=(p_evidence->>'observationUpper')::timestamptz;
        IF (ohi>=olo AND ohi-olo<=interval '5 seconds' AND observed BETWEEN olo AND ohi
            AND observed BETWEEN e.failure_started_at-interval '5 minutes' AND e.last_failed_at+interval '5 minutes'
            AND published<olo-interval '24 hours' AND p_evidence->>'failureReason'='STALE_SIGNATURES') IS NOT TRUE THEN
            RAISE EXCEPTION 'No independently established historical staleness'; END IF;
    ELSE
        PERFORM public.s1a_hash(p_evidence->>'cleanControlSha256');PERFORM public.s1a_hash(p_evidence->>'infectedControlSha256');
        IF (observed BETWEEN lo-interval '5 minutes' AND hi AND published>=hi-interval '24 hours'
            AND published<=lo+interval '5 minutes') IS NOT TRUE THEN RAISE EXCEPTION 'No fresh paired health evidence'; END IF;
    END IF;
    INSERT INTO public.platform_receipt_authority_assessments(receipt_id,generation,episode_id,kind,issuer,original_sha256,
        scanner_identity,published_at,observed_at,time_lower,time_upper,valid_until,evidence)
    SELECT p_receipt,p_generation,p_episode,p_kind,session_user,image_sha256,j.scanner_identity,published,observed,lo,hi,
        least(clock_timestamp()+interval '5 minutes',observed+interval '5 minutes'),p_evidence
        FROM public.platform_payment_receipts WHERE id=p_receipt RETURNING id INTO result;
    -- Historical stale proofs remain historical; freshness validity is required of the fresh assessment.
    PERFORM public.s1a_audit(p_receipt,'INDEPENDENT_ASSESSMENT_RECORDED',jsonb_build_object('assessmentId',result,'kind',p_kind));
    RETURN result;
END;
$$;

CREATE FUNCTION public.s1a_review_target(p_receipt UUID,p_generation BIGINT,p_episode UUID)
RETURNS public.platform_payment_receipt_scan_jobs LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$
DECLARE j public.platform_payment_receipt_scan_jobs%ROWTYPE;e public.platform_receipt_failure_episodes%ROWTYPE;
BEGIN
    SELECT * INTO STRICT j FROM public.platform_payment_receipt_scan_jobs WHERE receipt_id=p_receipt FOR UPDATE;
    SELECT * INTO STRICT e FROM public.platform_receipt_failure_episodes WHERE id=p_episode;
    IF j.security_status<>'SCAN_FAILED' OR j.job_state<>'HALTED' OR j.attempt_count NOT BETWEEN 1 AND 3
       OR j.fencing_generation IS DISTINCT FROM p_generation OR j.failure_episode_id IS DISTINCT FROM p_episode
       OR j.owner_id IS NOT NULL OR j.owner_principal IS NOT NULL OR j.lease_until IS NOT NULL
       OR j.verdict_digest IS NOT NULL OR e.receipt_id IS DISTINCT FROM p_receipt OR e.failure_class<>'UNKNOWN_FAILURE'
       OR e.infected_at IS NOT NULL OR e.retry_exhausted_at IS NOT NULL OR e.recovered_at IS NOT NULL
       OR NOT EXISTS (SELECT 1 FROM public.platform_payment_receipt_events WHERE receipt_id=p_receipt
            AND fencing_generation=p_generation AND event_type='SCAN_RESULT_VERIFIED' AND details->>'outcome'='UNKNOWN_FAILURE')
       OR (SELECT image_sha256 IS DISTINCT FROM sha256(original_image) FROM public.platform_payment_receipts WHERE id=p_receipt) THEN
        RAISE EXCEPTION 'Ineligible reviewed recovery'; END IF;
    RETURN j;
END;
$$;
CREATE FUNCTION public.s1w_recovery_review_authorize(p_receipt UUID,p_generation BIGINT,p_episode UUID,
        p_stale UUID,p_fresh UUID,p_reference TEXT,p_until TIMESTAMPTZ) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE j public.platform_payment_receipt_scan_jobs%ROWTYPE;s public.platform_receipt_authority_assessments%ROWTYPE;
    f public.platform_receipt_authority_assessments%ROWTYPE;result UUID;
BEGIN
    PERFORM public.s1w_authorize('REVIEWER');j:=public.s1a_review_target(p_receipt,p_generation,p_episode);
    SELECT * INTO STRICT s FROM public.platform_receipt_authority_assessments WHERE id=p_stale;
    SELECT * INTO STRICT f FROM public.platform_receipt_authority_assessments WHERE id=p_fresh;
    IF (s.kind='STALE_FAILURE' AND f.kind='FRESH_HEALTH' AND s.receipt_id=p_receipt AND f.receipt_id=p_receipt
        AND s.generation=p_generation AND f.generation=p_generation AND s.episode_id=p_episode AND f.episode_id=p_episode
        AND s.scanner_identity=j.scanner_identity AND f.scanner_identity=j.scanner_identity
        AND s.original_sha256=f.original_sha256 AND s.original_sha256=(SELECT image_sha256 FROM public.platform_payment_receipts WHERE id=p_receipt)
        AND pg_catalog.pg_has_role(s.issuer,'s1_receipt_conclusive_authority','MEMBER')
        AND pg_catalog.pg_has_role(f.issuer,'s1_receipt_conclusive_authority','MEMBER')
        AND f.valid_until>clock_timestamp() AND f.observed_at>=clock_timestamp()-interval '5 minutes'+interval '5 seconds'
        AND f.published_at>=clock_timestamp()-interval '24 hours'+interval '5 seconds'
        AND f.published_at<=clock_timestamp()+interval '5 minutes'-interval '5 seconds'
        AND p_until>clock_timestamp() AND p_until<=clock_timestamp()+interval '5 minutes' AND p_until<=f.valid_until
        AND length(btrim(p_reference)) BETWEEN 1 AND 200) IS NOT TRUE THEN RAISE EXCEPTION 'Missing independent recovery authorization evidence'; END IF;
    INSERT INTO public.platform_receipt_recovery_reviews(receipt_id,generation,attempt_number,episode_id,reviewer,
        review_reference,original_sha256,scanner_identity,stale_assessment,fresh_assessment,valid_until)
    VALUES (p_receipt,p_generation,j.attempt_count,p_episode,session_user,p_reference,s.original_sha256,j.scanner_identity,p_stale,p_fresh,p_until)
    RETURNING id INTO result;
    PERFORM public.s1a_audit(p_receipt,'RECOVERY_REVIEW_AUTHORIZED',jsonb_build_object('reviewId',result,'decision','APPROVE',
        'reviewReference',p_reference,'staleAssessment',p_stale,'freshAssessment',p_fresh));RETURN result;
END;
$$;
CREATE FUNCTION public.s1w_recovery_review_apply(p_review UUID) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE v public.platform_receipt_recovery_reviews%ROWTYPE;j public.platform_payment_receipt_scan_jobs%ROWTYPE;
    f public.platform_receipt_authority_assessments%ROWTYPE;
BEGIN
    PERFORM public.s1w_authorize('REVIEWER');
    SELECT * INTO STRICT v FROM public.platform_receipt_recovery_reviews WHERE id=p_review;
    j:=public.s1a_review_target(v.receipt_id,v.generation,v.episode_id);
    SELECT * INTO STRICT v FROM public.platform_receipt_recovery_reviews WHERE id=p_review FOR UPDATE;
    SELECT * INTO STRICT f FROM public.platform_receipt_authority_assessments WHERE id=v.fresh_assessment;
    IF v.reviewer<>session_user OR v.decision<>'APPROVE' OR v.consumed_at IS NOT NULL OR v.valid_until<=clock_timestamp()
       OR v.attempt_number<>j.attempt_count OR v.scanner_identity IS DISTINCT FROM j.scanner_identity
       OR v.original_sha256 IS DISTINCT FROM (SELECT image_sha256 FROM public.platform_payment_receipts WHERE id=v.receipt_id)
       OR NOT pg_catalog.pg_has_role(f.issuer,'s1_receipt_conclusive_authority','MEMBER')
       OR NOT (SELECT pg_catalog.pg_has_role(issuer,'s1_receipt_conclusive_authority','MEMBER')
                  FROM public.platform_receipt_authority_assessments WHERE id=v.stale_assessment)
       OR f.valid_until<=clock_timestamp() OR f.observed_at<clock_timestamp()-interval '5 minutes'+interval '5 seconds'
       OR f.published_at<clock_timestamp()-interval '24 hours'+interval '5 seconds' THEN RAISE EXCEPTION 'Expired, stale or replayed recovery review'; END IF;
    UPDATE public.platform_receipt_recovery_reviews SET consumed_at=clock_timestamp() WHERE id=v.id;
    UPDATE public.platform_payment_receipt_scan_jobs SET security_status='QUARANTINED',job_state='READY',
        due_at=clock_timestamp(),recovery_review_id=v.id WHERE receipt_id=v.receipt_id;
    IF v.valid_until<=clock_timestamp() OR f.valid_until<=clock_timestamp() THEN
        RAISE EXCEPTION 'Recovery review expired during audit/transition'; END IF;
    -- No scan, CLEAN, episode closure, counter reset, invoice write or account provisioning.
END;
$$;

CREATE FUNCTION public.s1a_conclusive_transition(o public.platform_payment_receipt_scan_jobs,n public.platform_payment_receipt_scan_jobs)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$
DECLARE a public.platform_receipt_conclusive_authorizations%ROWTYPE;r public.platform_receipt_authority_requests%ROWTYPE;
BEGIN
    PERFORM public.s1w_authorize('AUTHORITY');
    SELECT * INTO STRICT a FROM public.platform_receipt_conclusive_authorizations WHERE id=n.conclusive_authorization_id;
    SELECT * INTO STRICT r FROM public.platform_receipt_authority_requests WHERE id=a.request_id;
    IF (o.job_state='RUNNING' AND o.security_status='QUARANTINED' AND o.lease_until>clock_timestamp()
        AND r.state='PROCESSING' AND r.authority_principal=session_user AND a.issuer=session_user
        AND a.consumed_at IS NOT NULL AND a.valid_until>=clock_timestamp()
        AND r.receipt_id=o.receipt_id AND r.generation=o.fencing_generation AND r.attempt_number=o.attempt_count
        AND r.worker_id=o.owner_id AND r.worker_principal=o.owner_principal AND r.scanner_identity=o.scanner_identity
        AND r.original_sha256=(SELECT image_sha256 FROM public.platform_payment_receipts WHERE id=o.receipt_id)
        AND n.job_state='DONE' AND n.security_status=a.verdict AND n.owner_id IS NULL AND n.owner_principal IS NULL
        AND n.lease_until IS NULL AND n.verdict_digest=a.transcript_sha256 AND n.engine_version=a.engine
        AND n.signature_version=a.signatures AND n.scanned_at IS NOT NULL) IS NOT TRUE THEN
        RAISE EXCEPTION 'No independently consumed conclusive authorization'; END IF;
    IF (to_jsonb(n)-ARRAY['security_status','job_state','owner_id','owner_principal','lease_until','verdict_digest',
        'engine_version','signature_version','scanned_at','failure_episode_id','failure_started_at','last_failed_at',
        'retry_exhausted_at','conclusive_authorization_id']) IS DISTINCT FROM
       (to_jsonb(o)-ARRAY['security_status','job_state','owner_id','owner_principal','lease_until','verdict_digest',
        'engine_version','signature_version','scanned_at','failure_episode_id','failure_started_at','last_failed_at',
        'retry_exhausted_at','conclusive_authorization_id']) THEN RAISE EXCEPTION 'Conclusive transition changed immutable job fields'; END IF;
    PERFORM public.s1a_time(a.time_lower,a.time_upper);
    INSERT INTO public.platform_payment_receipt_events(scope,receipt_id,scanner_identity,episode_id,event_type,
        attempt_number,fencing_generation,attempt_phase,actor_kind,actor_identity,details)
    VALUES ('RECEIPT',n.receipt_id,n.scanner_identity,n.failure_episode_id,'SCAN_ATTEMPT_COMPLETED',n.attempt_count,
        n.fencing_generation,'FINISH','WORKER',session_user,jsonb_build_object('workerId',o.owner_id,
            'claimPrincipal',o.owner_principal,'authorizationId',a.id,'verdictDigest',encode(n.verdict_digest,'hex')));
END;
$$;
CREATE FUNCTION public.s1a_requeue_transition(o public.platform_payment_receipt_scan_jobs,n public.platform_payment_receipt_scan_jobs)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$
DECLARE v public.platform_receipt_recovery_reviews%ROWTYPE;
BEGIN
    PERFORM public.s1w_authorize('REVIEWER');
    SELECT * INTO STRICT v FROM public.platform_receipt_recovery_reviews WHERE id=n.recovery_review_id;
    IF (o.job_state='HALTED' AND o.security_status='SCAN_FAILED' AND o.attempt_count BETWEEN 1 AND 3
        AND n.job_state='READY' AND n.security_status='QUARANTINED' AND v.receipt_id=o.receipt_id
        AND v.generation=o.fencing_generation AND v.attempt_number=o.attempt_count AND v.episode_id=o.failure_episode_id
        AND v.reviewer=session_user AND v.consumed_at IS NOT NULL AND v.valid_until>=clock_timestamp()
        AND n.due_at>=v.consumed_at) IS NOT TRUE THEN RAISE EXCEPTION 'No independently authorized reviewed recovery'; END IF;
    IF (to_jsonb(n)-ARRAY['security_status','job_state','due_at','recovery_review_id']) IS DISTINCT FROM
       (to_jsonb(o)-ARRAY['security_status','job_state','due_at','recovery_review_id']) THEN
        RAISE EXCEPTION 'Reviewed recovery changed immutable history or counters'; END IF;
    PERFORM public.s1a_audit(o.receipt_id,'RECOVERY_REVIEW_APPLIED',jsonb_build_object('reviewId',v.id,
        'failureEpisode',o.failure_episode_id,'generation',o.fencing_generation,'reviewer',v.reviewer));
END;
$$;

-- Preserve V45 bodies and protections, extending only the explicit capability/transition boundaries.
CREATE OR REPLACE FUNCTION public.s1_assert_runtime() RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp AS $$
DECLARE c RECORD; capability_count INTEGER := 0; intake BOOLEAN := FALSE;
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname=session_user
        AND (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls))
       OR pg_catalog.has_schema_privilege(session_user,'public','CREATE') THEN
        RAISE EXCEPTION 'S1 requires a restricted runtime identity and trusted public schema';
    END IF;
    FOR c IN SELECT oid,rolname FROM pg_catalog.pg_roles WHERE rolname IN
        ('s1_receipt_intake','s1_receipt_scan_worker','s1_receipt_monitor','s1_receipt_alert_delivery','s1_receipt_conclusive_authority','s1_receipt_recovery_reviewer') LOOP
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
    IF pg_catalog.has_any_column_privilege(session_user,'public.platform_receipt_authority_requests','SELECT') OR pg_catalog.has_any_column_privilege(session_user,'public.platform_receipt_authority_assessments','SELECT') OR pg_catalog.has_any_column_privilege(session_user,'public.platform_receipt_conclusive_authorizations','SELECT') OR pg_catalog.has_any_column_privilege(session_user,'public.platform_receipt_recovery_reviews','SELECT') OR pg_catalog.has_any_column_privilege(session_user,'public.platform_payment_receipts','SELECT') THEN
        RAISE EXCEPTION 'Evidence must be read through a current claim';
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.s1w_authorize(p_capability TEXT) RETURNS void LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp AS $$
DECLARE required_role TEXT; r RECORD; memberships INTEGER := 0; allowed BOOLEAN := FALSE;
BEGIN
    PERFORM public.s1_assert_runtime();
    required_role := CASE p_capability WHEN 'SCAN' THEN 's1_receipt_scan_worker'
        WHEN 'MONITOR' THEN 's1_receipt_monitor' WHEN 'DELIVERY' THEN 's1_receipt_alert_delivery' WHEN 'AUTHORITY' THEN 's1_receipt_conclusive_authority' WHEN 'REVIEWER' THEN 's1_receipt_recovery_reviewer' END;
    FOR r IN SELECT oid,rolname FROM pg_catalog.pg_roles WHERE rolname IN
        ('s1_receipt_intake','s1_receipt_scan_worker','s1_receipt_monitor','s1_receipt_alert_delivery','s1_receipt_conclusive_authority','s1_receipt_recovery_reviewer') LOOP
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

CREATE OR REPLACE FUNCTION public.s1_scan_foundation_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, pg_temp AS $$
DECLARE t TIMESTAMPTZ := clock_timestamp(); phase TEXT; kind TEXT;
BEGIN
    IF current_user <> pg_catalog.pg_get_userbyid((SELECT relowner FROM pg_catalog.pg_class WHERE oid=TG_RELID))
       OR TG_OP='DELETE' THEN RAISE EXCEPTION 'Restricted scan transition'; END IF;
    -- V46 exceptions authenticate a different principal; never impersonate the claim owner.
    IF TG_OP='UPDATE' THEN
        IF NEW.job_state='DONE' THEN
            PERFORM public.s1a_conclusive_transition(OLD,NEW);RETURN NEW;
        END IF;
        IF OLD.job_state='HALTED' AND NEW.job_state='READY' THEN
            PERFORM public.s1a_requeue_transition(OLD,NEW);RETURN NEW;
        END IF;
        IF NEW.conclusive_authorization_id IS DISTINCT FROM OLD.conclusive_authorization_id
           OR NEW.recovery_review_id IS DISTINCT FROM OLD.recovery_review_id THEN
            RAISE EXCEPTION 'Immutable security authorization linkage';
        END IF;
    ELSE
        IF NEW.conclusive_authorization_id IS NOT NULL OR NEW.recovery_review_id IS NOT NULL THEN
            RAISE EXCEPTION 'New jobs cannot assert historical authority';
        END IF;
    END IF;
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

CREATE OR REPLACE FUNCTION public.s1w_scan_finish(p_receipt UUID,p_worker UUID,p_generation BIGINT,p_outcome TEXT,
    p_verification_digest BYTEA,p_observed_hash BYTEA,p_engine TEXT,p_signatures TEXT,p_outage UUID)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE j public.platform_payment_receipt_scan_jobs%ROWTYPE;e public.platform_receipt_failure_episodes%ROWTYPE;
    exhausted BOOLEAN;retry BOOLEAN;episode UUID;
BEGIN
    PERFORM public.s1w_authorize('SCAN');
    IF p_outcome IN ('CLEAN','INFECTED') THEN RAISE EXCEPTION 'Independent conclusive authority required'; END IF;
    IF p_outcome IS NULL OR p_outcome NOT IN ('TRANSIENT_FAILURE','PERMANENT_FAILURE','INTEGRITY_FAILURE','UNKNOWN_FAILURE')
       OR p_verification_digest IS NULL OR octet_length(p_verification_digest)<>32 THEN
        RAISE EXCEPTION 'Verified nonconclusive result required'; END IF;
    j:=public.s1w_scan_lock(p_receipt,p_worker,p_generation);
    exhausted:=j.attempt_count>=4;retry:=p_outcome='TRANSIENT_FAILURE' AND NOT exhausted;
    episode:=public.s1w_receipt_failure(p_receipt,j.scanner_identity,p_outcome,exhausted,p_outage);
    SELECT * INTO STRICT e FROM public.platform_receipt_failure_episodes WHERE id=episode;
    PERFORM public.s1w_scan_lock(p_receipt,p_worker,p_generation);
    UPDATE public.platform_payment_receipt_scan_jobs SET job_state=CASE WHEN retry THEN 'READY' ELSE 'HALTED' END,
        security_status=CASE WHEN retry THEN 'QUARANTINED' ELSE 'SCAN_FAILED' END,
        owner_id=NULL,owner_principal=NULL,lease_until=NULL,
        due_at=clock_timestamp()+make_interval(secs=>CASE j.attempt_count WHEN 1 THEN 60 WHEN 2 THEN 300 ELSE 900 END),
        failure_episode_id=e.id,failure_started_at=e.failure_started_at,last_failed_at=e.last_failed_at,
        retry_exhausted_at=e.retry_exhausted_at WHERE receipt_id=p_receipt;
    INSERT INTO public.platform_payment_receipt_events(scope,receipt_id,scanner_identity,episode_id,event_type,
        actor_kind,actor_identity,attempt_number,fencing_generation,details)
    VALUES ('RECEIPT',p_receipt,j.scanner_identity,e.id,'SCAN_RESULT_VERIFIED','WORKER',session_user,
        j.attempt_count,j.fencing_generation,jsonb_build_object('outcome',p_outcome,
            'verificationDigest',encode(p_verification_digest,'hex'),'observedHash',encode(p_observed_hash,'hex')));
END;
$$;

-- Install ownership, immutable-binding and no-truncate guards on every new table.
DO $$
DECLARE n TEXT;
BEGIN
    FOREACH n IN ARRAY ARRAY['platform_receipt_authority_requests','platform_receipt_authority_assessments',
        'platform_receipt_conclusive_authorizations','platform_receipt_recovery_reviews'] LOOP
        EXECUTE format('CREATE TRIGGER trg_s1a_owner BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.s1w_owner_guard()',n);
        EXECUTE format('CREATE TRIGGER trg_s1a_bindings BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.s1a_binding_guard()',n);
        EXECUTE format('CREATE TRIGGER trg_s1a_no_truncate BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.s1_receipt_immutable()',n);
    END LOOP;
END;
$$;

-- Strip inherited/default ACLs from all new tables/functions. No runtime DML, SELECT,
-- sequence, helper EXECUTE, owner membership, role creation or password is granted.
DO $$
DECLARE f RECORD;a RECORD;t RECORD;grantee_name TEXT;
BEGIN
    FOR f IN SELECT p.oid,p.proowner,p.proacl FROM pg_catalog.pg_proc p
        WHERE p.pronamespace='public'::regnamespace AND
        (left(p.proname,4)='s1a_' OR p.proname IN ('s1w_scan_request_authority','s1w_scan_authority_status',
         's1w_authority_take','s1w_authority_nonconclusive','s1w_authority_issue','s1w_authority_finalize',
         's1w_authority_record_assessment','s1w_recovery_review_authorize','s1w_recovery_review_apply')) LOOP
        FOR a IN SELECT DISTINCT grantee FROM pg_catalog.aclexplode(coalesce(f.proacl,pg_catalog.acldefault('f',f.proowner))) WHERE grantee<>f.proowner LOOP
            grantee_name:=CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE quote_ident(pg_catalog.pg_get_userbyid(a.grantee)) END;
            EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %s',f.oid::regprocedure,grantee_name);
        END LOOP;
    END LOOP;
    FOR t IN SELECT oid,relowner,relacl FROM pg_catalog.pg_class WHERE oid IN
        ('public.platform_receipt_authority_requests'::regclass,'public.platform_receipt_authority_assessments'::regclass,
         'public.platform_receipt_conclusive_authorizations'::regclass,'public.platform_receipt_recovery_reviews'::regclass) LOOP
        FOR a IN SELECT DISTINCT grantee FROM pg_catalog.aclexplode(coalesce(t.relacl,pg_catalog.acldefault('r',t.relowner))) WHERE grantee<>t.relowner LOOP
            grantee_name:=CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE quote_ident(pg_catalog.pg_get_userbyid(a.grantee)) END;
            EXECUTE format('REVOKE ALL ON TABLE %s FROM %s',t.oid::regclass,grantee_name);
        END LOOP;
    END LOOP;
END;
$$;
GRANT USAGE ON SCHEMA public TO s1_receipt_conclusive_authority,s1_receipt_recovery_reviewer;
GRANT EXECUTE ON FUNCTION public.s1w_scan_request_authority(UUID,UUID,BIGINT),
    public.s1w_scan_authority_status(UUID,UUID,BIGINT) TO s1_receipt_scan_worker;
GRANT EXECUTE ON FUNCTION public.s1w_authority_take(UUID),public.s1w_authority_nonconclusive(UUID),
    public.s1w_authority_issue(UUID,UUID,JSONB,TIMESTAMPTZ),public.s1w_authority_finalize(UUID),
    public.s1w_authority_record_assessment(UUID,BIGINT,UUID,TEXT,JSONB) TO s1_receipt_conclusive_authority;
GRANT EXECUTE ON FUNCTION public.s1w_recovery_review_authorize(UUID,BIGINT,UUID,UUID,UUID,TEXT,TIMESTAMPTZ),
    public.s1w_recovery_review_apply(UUID) TO s1_receipt_recovery_reviewer;
-- No conclusive SCAN compatibility escape, automatic historical rewrite or role provisioning.
