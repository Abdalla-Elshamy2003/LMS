-- Lookups the app makes by these columns had no index, so each read the whole table.
CREATE INDEX IF NOT EXISTS idx_students_user ON students(user_id);
CREATE INDEX IF NOT EXISTS idx_guardians_user ON guardians(user_id);
CREATE INDEX IF NOT EXISTS idx_student_guardians_guardian ON student_guardians(guardian_id);
CREATE INDEX IF NOT EXISTS idx_certificates_student ON certificates(tenant_id, student_id);
CREATE INDEX IF NOT EXISTS idx_exam_questions_question ON exam_questions(question_id);
CREATE INDEX IF NOT EXISTS idx_student_answers_question ON student_answers(question_id);
CREATE INDEX IF NOT EXISTS idx_checkpoints_lesson ON lesson_checkpoints(lesson_id);
CREATE INDEX IF NOT EXISTS idx_lesson_materials_video ON lesson_materials(video_asset_id);
CREATE INDEX IF NOT EXISTS idx_center_groups_teacher ON center_groups(teacher_id);
CREATE INDEX IF NOT EXISTS idx_class_sessions_group ON class_sessions(group_id);
CREATE INDEX IF NOT EXISTS idx_class_sessions_teacher ON class_sessions(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_academies_manager ON teacher_academies(manager_tenant_id);

-- Money: what a student bought, holds or owes.
CREATE INDEX IF NOT EXISTS idx_plan_subscriptions_student ON plan_subscriptions(student_id, status);
CREATE INDEX IF NOT EXISTS idx_bundle_subscriptions_user ON bundle_subscriptions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_payment_submissions_student ON payment_submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_payment_submissions_reference ON payment_submissions(reference) WHERE reference <> '';
CREATE INDEX IF NOT EXISTS idx_course_codes_course ON course_access_codes(course_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_student ON course_purchase_orders(student_id, course_id);
CREATE INDEX IF NOT EXISTS idx_payments_tenant ON payments(tenant_id, paid_at);
CREATE INDEX IF NOT EXISTS idx_invoices_tenant ON invoices(tenant_id);
CREATE INDEX IF NOT EXISTS idx_installments_tenant ON installments(tenant_id, status);
-- Every card callback looks its order up by this number.
CREATE INDEX IF NOT EXISTS idx_purchase_orders_gateway ON course_purchase_orders(gateway_order_id) WHERE gateway_order_id IS NOT NULL;

-- Rows that named a parent without the database checking it. NOT VALID: new rows are checked from now on, and an old
-- installation with a stray row still starts.
ALTER TABLE forum_replies ADD CONSTRAINT fk_forum_replies_topic FOREIGN KEY (topic_id) REFERENCES forum_topics(id) ON DELETE CASCADE NOT VALID;
ALTER TABLE forum_likes ADD CONSTRAINT fk_forum_likes_topic FOREIGN KEY (topic_id) REFERENCES forum_topics(id) ON DELETE CASCADE NOT VALID;
ALTER TABLE password_reset_tokens ADD CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE NOT VALID;
ALTER TABLE student_gate_logs ADD CONSTRAINT fk_gate_logs_student FOREIGN KEY (student_id) REFERENCES students(id) NOT VALID;
