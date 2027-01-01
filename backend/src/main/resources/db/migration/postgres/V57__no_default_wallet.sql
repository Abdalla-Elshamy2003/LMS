-- V40 filled in one owner's wallet and switched it on. A new installation must not ask its students to pay a number it
-- never chose: with nobody in the database yet, the wallets start empty and off until head office fills them in. An
-- installation already in use (it has accounts) keeps its settings exactly as they are.
UPDATE payment_methods SET enabled = FALSE, account = '', account_name = '', whatsapp = ''
WHERE code IN ('VODAFONE_CASH', 'INSTAPAY')
  AND NOT EXISTS (SELECT 1 FROM users)
  AND NOT EXISTS (SELECT 1 FROM tenants);
