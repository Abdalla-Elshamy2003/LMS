-- A student with no marks, attendance or homework yet has no rate at all, which is not the same as 0%.
ALTER TABLE students ALTER COLUMN avg_score       DROP NOT NULL;
ALTER TABLE students ALTER COLUMN attendance_rate DROP NOT NULL;
ALTER TABLE students ALTER COLUMN homework_rate   DROP NOT NULL;
ALTER TABLE students ALTER COLUMN overall_percent DROP NOT NULL;
ALTER TABLE students ALTER COLUMN avg_score       DROP DEFAULT;
ALTER TABLE students ALTER COLUMN attendance_rate DROP DEFAULT;
ALTER TABLE students ALTER COLUMN homework_rate   DROP DEFAULT;
ALTER TABLE students ALTER COLUMN overall_percent DROP DEFAULT;

-- When the figures above were last computed. NULL: not yet with the rules of this version; a background job picks those up.
ALTER TABLE students ADD COLUMN metrics_at TEXT;
CREATE INDEX idx_students_metrics_due ON students(id) WHERE metrics_at IS NULL;

-- The weekly slot a class session was started from, so a slot is started once a day.
ALTER TABLE class_sessions ADD COLUMN slot_id BIGINT REFERENCES schedule_slots(id);
-- The code shown just before the current one keeps working until its own expiry, so refreshing the screen fails nobody mid-scan.
ALTER TABLE class_sessions ADD COLUMN qr_prev_token TEXT;
ALTER TABLE class_sessions ADD COLUMN qr_prev_expires_at TEXT;
CREATE INDEX idx_sessions_tenant_start ON class_sessions(tenant_id, scheduled_start);

-- Who added a calendar event: a teacher changes their own events only.
ALTER TABLE calendar_events ADD COLUMN created_by BIGINT;
-- Period reports read the marks of a month or a term.
CREATE INDEX idx_grades_tenant_recorded ON grade_items(tenant_id, recorded_at);
-- Who typed a manual mark, so a teacher in a school deletes their own only.
ALTER TABLE grade_items ADD COLUMN created_by BIGINT;
