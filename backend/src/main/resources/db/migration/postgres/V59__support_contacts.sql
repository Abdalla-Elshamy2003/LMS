-- A guardian writing on WhatsApp may have no account: the case then carries their name and number instead of a user,
-- so the message is never filed under (and readable by) the student.
ALTER TABLE support_cases ALTER COLUMN created_by_user_id DROP NOT NULL;
ALTER TABLE support_cases ADD COLUMN contact_name TEXT;
ALTER TABLE support_cases ADD COLUMN contact_phone TEXT;
ALTER TABLE support_cases ADD CONSTRAINT support_cases_has_sender CHECK (created_by_user_id IS NOT NULL OR contact_phone IS NOT NULL);
CREATE INDEX idx_support_cases_contact ON support_cases (contact_phone) WHERE contact_phone IS NOT NULL;

ALTER TABLE support_messages ALTER COLUMN author_user_id DROP NOT NULL;
-- The provider's message id: Meta repeats a webhook it got no answer for.
ALTER TABLE support_messages ADD COLUMN external_id TEXT;
CREATE UNIQUE INDEX uq_support_messages_external ON support_messages (external_id) WHERE external_id IS NOT NULL;

-- Finding a sender by the last 9 digits of their number (see communication/WhatsAppSenders).
CREATE INDEX idx_users_phone_tail ON users (right(regexp_replace(phone, '[^0-9]', '', 'g'), 9)) WHERE phone IS NOT NULL;
CREATE INDEX idx_students_phone_tail ON students (right(regexp_replace(phone, '[^0-9]', '', 'g'), 9)) WHERE phone IS NOT NULL;
CREATE INDEX idx_guardians_phone_tail ON guardians (right(regexp_replace(phone, '[^0-9]', '', 'g'), 9)) WHERE phone IS NOT NULL;
