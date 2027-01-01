-- Whose session it was and the center's cut of it, fixed on the day it met (as its price already is): changing a
-- teacher's percentage or moving a group to another teacher must not rewrite settled months. What past sessions were
-- really agreed at was never stored, so they take today's values.
ALTER TABLE center_sessions ADD COLUMN teacher_id BIGINT REFERENCES center_teachers(id);
ALTER TABLE center_sessions ADD COLUMN center_percent INT;
UPDATE center_sessions s SET teacher_id = t.id, center_percent = t.center_percent
FROM center_groups g JOIN center_teachers t ON t.id = g.teacher_id
WHERE g.id = s.group_id;
ALTER TABLE center_sessions ALTER COLUMN teacher_id SET NOT NULL;
ALTER TABLE center_sessions ALTER COLUMN center_percent SET NOT NULL;
CREATE INDEX idx_center_sessions_teacher ON center_sessions(teacher_id);
CREATE INDEX idx_center_reservations_student ON center_book_reservations(student_id);
