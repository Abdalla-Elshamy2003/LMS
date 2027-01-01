-- One answer per student per lesson question. Two requests at once could have stored two; keep the latest.
DELETE FROM lesson_checkpoint_answers a
 USING lesson_checkpoint_answers b
 WHERE a.tenant_id = b.tenant_id AND a.checkpoint_id = b.checkpoint_id AND a.student_id = b.student_id AND a.id < b.id;
CREATE UNIQUE INDEX ux_checkpoint_answer_student ON lesson_checkpoint_answers(checkpoint_id, student_id);

-- A lesson scheduled for later still owes its students the "new lesson" notice, sent once it opens.
ALTER TABLE lessons ADD COLUMN news_pending BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE lessons SET news_pending = TRUE WHERE release_at IS NOT NULL AND CAST(release_at AS TIMESTAMPTZ) > now();
CREATE INDEX idx_lessons_news_pending ON lessons(id) WHERE news_pending;
