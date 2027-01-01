-- Roles that migrations V44-V46 rely on. They belong to the PostgreSQL cluster, not to one database, so the
-- application never creates them: V46 refuses to run without them. Safe to run again at any time.
--
--   psql -v ON_ERROR_STOP=1 -U <superuser> -d postgres -f ops/db-roles/receipt-roles.sql
DO $$
DECLARE
    wanted TEXT;
BEGIN
    IF NOT (SELECT rolsuper FROM pg_catalog.pg_roles WHERE rolname = current_user) THEN
        -- Since PostgreSQL 16 a CREATEROLE user becomes a member of every role it makes, and V46 forbids one login
        -- holding several of these.
        RAISE EXCEPTION 'Run ops/db-roles/receipt-roles.sql as a superuser';
    END IF;
    FOREACH wanted IN ARRAY ARRAY['s1_receipt_intake', 's1_receipt_scan_worker', 's1_receipt_monitor',
        's1_receipt_alert_delivery', 's1_receipt_conclusive_authority', 's1_receipt_recovery_reviewer'] LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = wanted) THEN
            EXECUTE format('CREATE ROLE %I NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS', wanted);
        ELSIF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = wanted
            AND (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)) THEN
            RAISE EXCEPTION 'Role % exists with more rights than it may have; review it by hand', wanted;
        END IF;
    END LOOP;
END;
$$;
