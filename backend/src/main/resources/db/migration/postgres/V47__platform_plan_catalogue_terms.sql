-- Catalogue schema only. No plan data, publication, eligibility or commercial defaults.
ALTER TABLE public.platform_plans
    ADD COLUMN public_key VARCHAR(64) UNIQUE,
    ADD COLUMN pricing_mode VARCHAR(16),
    ADD COLUMN commercial_terms JSONB,
    ALTER COLUMN price DROP NOT NULL,
    ADD CONSTRAINT ck_platform_plan_pricing CHECK ((
        (pricing_mode IS NULL AND public_key IS NULL AND commercial_terms IS NULL AND price IS NOT NULL)
        OR (pricing_mode IN ('FIXED','QUOTE') AND public_key ~ '^[a-z][a-z0-9_-]{1,63}$'
            AND public_key IS NOT NULL AND
            ((pricing_mode='FIXED' AND price IS NOT NULL) OR (pricing_mode='QUOTE' AND price IS NULL)))) IS TRUE);

CREATE FUNCTION public.platform_plan_catalogue_guard() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,pg_temp AS $$
DECLARE t JSONB; k TEXT; v JSONB; l JSONB; kind TEXT;
BEGIN
    IF TG_OP='UPDATE' AND OLD.published THEN
        IF NOT NEW.published OR ROW(NEW.code,NEW.name,NEW.price,NEW.currency,NEW.public_key,NEW.pricing_mode,NEW.commercial_terms)
            IS DISTINCT FROM ROW(OLD.code,OLD.name,OLD.price,OLD.currency,OLD.public_key,OLD.pricing_mode,OLD.commercial_terms) THEN
            RAISE EXCEPTION 'PUBLISHED_PLAN_TERMS_IMMUTABLE';
        END IF;
        RETURN NEW; -- existing legacy publications remain unchanged and visible
    END IF;
    t:=NEW.commercial_terms;
    IF NEW.pricing_mode IS NULL THEN
        IF NEW.published THEN RAISE EXCEPTION 'INVALID_PLAN_TERMS'; END IF;
        RETURN NEW;
    END IF;
    IF NEW.code !~ '^[A-Z][A-Z0-9_-]{1,63}$' OR length(btrim(NEW.name))=0
        OR NEW.currency !~ '^[A-Z]{3}$' THEN RAISE EXCEPTION 'INVALID_PLAN_TERMS'; END IF;
    IF t IS NULL THEN
        IF NEW.published THEN RAISE EXCEPTION 'INVALID_PLAN_TERMS'; END IF;
        RETURN NEW;
    END IF;
    IF (jsonb_typeof(t)='object' AND octet_length(t::text)<=16384
        AND jsonb_typeof(t->'version')='number' AND t->>'version' ~ '^[1-9][0-9]*$'
        AND (t->>'version')::numeric<=9223372036854775807
        AND jsonb_typeof(t->'effectiveAt')='string'
        AND jsonb_typeof(t->'eligibleAccountTypes')='array'
        AND jsonb_array_length(t->'eligibleAccountTypes') BETWEEN 1 AND 2
        AND t->'eligibleAccountTypes' <@ '["TEACHER","CENTER"]'::jsonb) IS NOT TRUE THEN
        RAISE EXCEPTION 'INVALID_PLAN_TERMS';
    END IF;
    IF NOT isfinite((t->>'effectiveAt')::timestamptz) THEN RAISE EXCEPTION 'INVALID_PLAN_TERMS'; END IF;
    FOR k IN SELECT jsonb_object_keys(t) LOOP
        IF NOT k=ANY(ARRAY['version','effectiveAt','eligibleAccountTypes','billingPeriod','teacherSeats',
            'activeStudents','storageBytes','additionalStudentPrice','features','restrictions']) THEN
            RAISE EXCEPTION 'INVALID_PLAN_TERMS'; END IF;
    END LOOP;
    IF t->>'billingPeriod' IS NOT NULL AND t->>'billingPeriod'<>'CALENDAR_MONTH' THEN RAISE EXCEPTION 'INVALID_PLAN_TERMS'; END IF;
    FOREACH k IN ARRAY ARRAY['teacherSeats','activeStudents','storageBytes'] LOOP
        l:=t->k;
        IF l IS NOT NULL AND l<>'null'::jsonb THEN
            IF (jsonb_typeof(l)='object' AND l ? 'mode' AND
                ((l->>'mode'='UNLIMITED' AND l->>'value' IS NULL)
                OR (l->>'mode'='LIMITED' AND jsonb_typeof(l->'value')='number'
                    AND l->>'value' ~ '^(0|[1-9][0-9]*)$' AND (l->>'value')::numeric<=9223372036854775807))) IS NOT TRUE
                OR (l-ARRAY['mode','value'])<>'{}'::jsonb THEN RAISE EXCEPTION 'INVALID_PLAN_TERMS'; END IF;
        END IF;
    END LOOP;
    IF t->>'additionalStudentPrice' IS NOT NULL AND
        (jsonb_typeof(t->'additionalStudentPrice')='number' AND (t->>'additionalStudentPrice')::numeric>=0
            AND (t->>'additionalStudentPrice')::numeric<10000000000
            AND scale((t->>'additionalStudentPrice')::numeric)<=2) IS NOT TRUE THEN RAISE EXCEPTION 'INVALID_PLAN_TERMS'; END IF;
    FOREACH k IN ARRAY ARRAY['features','restrictions'] LOOP
        IF t->k IS NOT NULL AND t->k<>'null'::jsonb THEN
            IF jsonb_typeof(t->k)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(t->k))>100 THEN RAISE EXCEPTION 'INVALID_PLAN_TERMS'; END IF;
            FOR kind,v IN SELECT * FROM jsonb_each(t->k) LOOP
                IF kind !~ '^[A-Z][A-Z0-9_]{0,63}$' OR jsonb_typeof(v)<>'boolean' THEN RAISE EXCEPTION 'INVALID_PLAN_TERMS'; END IF;
            END LOOP;
        END IF;
    END LOOP;
    IF NEW.published AND NEW.pricing_mode='FIXED' THEN
        IF NEW.price<=0 THEN RAISE EXCEPTION 'INVALID_PLAN_TERMS'; END IF;
        FOREACH k IN ARRAY ARRAY['billingPeriod','teacherSeats','activeStudents','storageBytes','additionalStudentPrice','features','restrictions'] LOOP
            IF t->k IS NULL OR t->k='null'::jsonb THEN RAISE EXCEPTION 'INVALID_PLAN_TERMS'; END IF;
        END LOOP;
    END IF;
    RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_plan_catalogue_guard() FROM PUBLIC;
CREATE TRIGGER trg_platform_plan_catalogue BEFORE INSERT OR UPDATE ON public.platform_plans
    FOR EACH ROW EXECUTE FUNCTION public.platform_plan_catalogue_guard();
