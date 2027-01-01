-- The moment that decides whether a homework is late. A revision the teacher asked for keeps the moment of the
-- work it revises. NULL = submitted_at.
ALTER TABLE submissions ADD COLUMN counted_at TEXT;
