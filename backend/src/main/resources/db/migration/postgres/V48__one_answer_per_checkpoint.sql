-- One answer per student per in-video question, as V23 intended. Two quick taps could save two rows, after which
-- reading "my answer" failed. The newest row is the one that counts.
DELETE FROM lesson_checkpoint_answers older
USING lesson_checkpoint_answers newer
WHERE older.checkpoint_id = newer.checkpoint_id AND older.student_id = newer.student_id AND older.id < newer.id;

CREATE UNIQUE INDEX uq_checkpoint_answer_student ON lesson_checkpoint_answers(checkpoint_id, student_id);
