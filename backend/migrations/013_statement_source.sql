-- MON-72: what the statement view shows about a file and about each category.
ALTER TABLE statements ADD COLUMN file_name TEXT;

-- Where the current category came from: 'rule', 'own-account', or NULL (set by hand).
ALTER TABLE transactions ADD COLUMN matched_by TEXT CHECK (matched_by IN ('rule', 'own-account'));

UPDATE transactions SET matched_by = 'rule'
WHERE rule_id IS NOT NULL
  AND category_id = (SELECT category_id FROM rules WHERE rules.id = transactions.rule_id);

UPDATE transactions SET matched_by = 'own-account'
WHERE matched_by IS NULL AND is_manual = 0
  AND category_id IN (SELECT id FROM categories WHERE kind = 'transfer')
  AND (
    counterparty_iban IN (SELECT iban FROM accounts WHERE iban IS NOT NULL)
    OR raw_description IN (
      SELECT space_name FROM transactions AS other
      WHERE other.statement_id = transactions.statement_id AND other.space_name IS NOT NULL
    )
  );
