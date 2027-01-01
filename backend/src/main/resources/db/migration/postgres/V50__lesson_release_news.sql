-- A lesson scheduled for later still owes its students the "new lesson" notice, sent once it opens.
ALTER TABLE lessons ADD COLUMN news_pending BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE lessons SET news_pending = TRUE WHERE release_at IS NOT NULL AND CAST(release_at AS TIMESTAMPTZ) > now();
CREATE INDEX idx_lessons_news_pending ON lessons(id) WHERE news_pending;
