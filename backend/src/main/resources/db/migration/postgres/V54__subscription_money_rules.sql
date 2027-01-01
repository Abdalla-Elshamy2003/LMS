-- A rejected (or replaced) subscription request keeps its row, with the reason, instead of being deleted: deleting it
-- also deleted the invoices and receipts hanging off it, before head office had looked at the money.
ALTER TABLE plan_subscriptions ADD COLUMN note TEXT NOT NULL DEFAULT '';

-- What a code was sold for, fixed when it is made. NULL (codes made before this): the plan's own length when used.
ALTER TABLE plan_access_codes ADD COLUMN months INT;
ALTER TABLE plan_access_codes ADD COLUMN price NUMERIC(10,2);

-- Money records are never removed by deleting what they point at.
ALTER TABLE plan_subscriptions DROP CONSTRAINT IF EXISTS plan_subscriptions_plan_id_fkey,
    ADD CONSTRAINT plan_subscriptions_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES subscription_plans(id) ON DELETE RESTRICT;
ALTER TABLE plan_access_codes DROP CONSTRAINT IF EXISTS plan_access_codes_plan_id_fkey,
    ADD CONSTRAINT plan_access_codes_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES subscription_plans(id) ON DELETE RESTRICT;
ALTER TABLE payment_invoices DROP CONSTRAINT IF EXISTS payment_invoices_plan_subscription_id_fkey,
    ADD CONSTRAINT payment_invoices_plan_subscription_id_fkey FOREIGN KEY (plan_subscription_id) REFERENCES plan_subscriptions(id) ON DELETE RESTRICT;
ALTER TABLE payment_submissions DROP CONSTRAINT IF EXISTS payment_submissions_plan_subscription_id_fkey,
    ADD CONSTRAINT payment_submissions_plan_subscription_id_fkey FOREIGN KEY (plan_subscription_id) REFERENCES plan_subscriptions(id) ON DELETE RESTRICT;
ALTER TABLE payment_submissions DROP CONSTRAINT IF EXISTS payment_submissions_invoice_id_fkey,
    ADD CONSTRAINT payment_submissions_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES payment_invoices(id) ON DELETE RESTRICT;
ALTER TABLE bundle_access_codes DROP CONSTRAINT IF EXISTS bundle_access_codes_bundle_id_fkey,
    ADD CONSTRAINT bundle_access_codes_bundle_id_fkey FOREIGN KEY (bundle_id) REFERENCES teacher_bundles(id) ON DELETE RESTRICT;
ALTER TABLE bundle_subscriptions DROP CONSTRAINT IF EXISTS bundle_subscriptions_bundle_id_fkey,
    ADD CONSTRAINT bundle_subscriptions_bundle_id_fkey FOREIGN KEY (bundle_id) REFERENCES teacher_bundles(id) ON DELETE RESTRICT;
ALTER TABLE bundle_enrollments DROP CONSTRAINT IF EXISTS bundle_enrollments_subscription_id_fkey,
    ADD CONSTRAINT bundle_enrollments_subscription_id_fkey FOREIGN KEY (subscription_id) REFERENCES bundle_subscriptions(id) ON DELETE RESTRICT;

CREATE INDEX idx_payment_submissions_tenant ON payment_submissions(tenant_id, id DESC);
CREATE INDEX idx_payment_submissions_invoice ON payment_submissions(invoice_id);
CREATE INDEX idx_bundle_enrollments_enrollment ON bundle_enrollments(enrollment_id);
CREATE INDEX idx_access_codes_used_by ON course_access_codes(used_by_student_id, course_id);

-- A deleted package is archived, so who bought it and with which code stays known.
ALTER TABLE teacher_bundles ADD COLUMN archived_at TEXT;

-- INACTIVE means "the teacher closed it", and nothing reopens it by itself. Cancelling a package used to write the same
-- status; those courses are only waiting to be paid for again, which is EXPIRED. Both are equally closed to the student.
UPDATE enrollments e SET status = 'EXPIRED'
WHERE e.status = 'INACTIVE'
  AND EXISTS (SELECT 1 FROM bundle_enrollments be JOIN bundle_subscriptions s ON s.id = be.subscription_id
              WHERE be.enrollment_id = e.id AND s.status = 'CANCELLED')
  AND NOT EXISTS (SELECT 1 FROM bundle_enrollments be JOIN bundle_subscriptions s ON s.id = be.subscription_id
                  WHERE be.enrollment_id = e.id AND s.status = 'ACTIVE');
