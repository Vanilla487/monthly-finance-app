-- Everything is kept in euros: files in another currency are converted when they're
-- uploaded. For a short while (migration 014) amounts were stored in the account's own
-- currency, so convert those at the rate of their month's end, or the closest one known.
CREATE TEMP TABLE foreign_statements AS
SELECT statements.id,
  (SELECT rate FROM exchange_rates
   WHERE currency = accounts.currency
   ORDER BY abs(julianday(as_of) - julianday(statements.month || '-01', '+1 month', '-1 day'))
   LIMIT 1) AS rate
FROM statements
JOIN accounts ON accounts.id = statements.account_id
WHERE accounts.currency <> 'EUR';

UPDATE transactions
SET amount = ROUND(amount * (SELECT rate FROM foreign_statements WHERE id = transactions.statement_id), 2)
WHERE statement_id IN (SELECT id FROM foreign_statements WHERE rate IS NOT NULL);

-- Without any rate the amounts would pass for euros. Those files have to be uploaded
-- again (the app has just backed up the database).
DELETE FROM transactions WHERE statement_id IN (SELECT id FROM foreign_statements WHERE rate IS NULL);
DELETE FROM statements WHERE id IN (SELECT id FROM foreign_statements WHERE rate IS NULL);
DROP TABLE foreign_statements;

ALTER TABLE statements DROP COLUMN closing_balance;
ALTER TABLE savings_entries DROP COLUMN parts; -- `amount` already was the total in euros
DELETE FROM exchange_rates WHERE source = 'manual'; -- typed rates now go with the upload
