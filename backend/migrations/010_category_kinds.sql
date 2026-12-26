-- MON-58: what a category means for the month's totals.
--   spending / income : counted as such
--   transfer          : money moving between the household's own accounts; neutral
--   invested          : not spending; reduces the savings figure
ALTER TABLE categories ADD COLUMN kind TEXT NOT NULL DEFAULT 'spending'
  CHECK (kind IN ('spending', 'income', 'transfer', 'invested'));
ALTER TABLE categories ADD COLUMN is_builtin INTEGER NOT NULL DEFAULT 0;
-- Set on "Salary · <name>" categories, which follow the household member
ALTER TABLE categories ADD COLUMN member_id INTEGER REFERENCES members(id);

-- The old seeds go, unless something still uses them: categories on existing
-- transactions and rules are never silently dropped.
DELETE FROM categories
WHERE name IN ('Savings', 'Fixed Costs')
  AND id NOT IN (SELECT category_id FROM transactions WHERE category_id IS NOT NULL)
  AND id NOT IN (SELECT category_id FROM rules);

-- Colours from the design, only where the seeded colour was never changed
UPDATE categories SET color = 'red'  WHERE name = 'Groceries' AND color = 'yellow';
UPDATE categories SET color = 'teal' WHERE name = 'Eating Out' AND color = 'pink';
UPDATE categories SET color = 'pink' WHERE name = 'Discretionary' AND color = 'purple';

INSERT INTO categories (name, color, kind, is_builtin) VALUES
  ('Transfer', 'grey', 'transfer', 1),
  ('Invested', 'blue', 'invested', 1);

INSERT INTO categories (name, color, kind)
SELECT v.name, v.color, v.kind
FROM (
  SELECT 'Other income' AS name, 'green' AS color, 'income' AS kind
  UNION ALL SELECT 'Housing & Bills', 'blue', 'spending'
  UNION ALL SELECT 'Groceries', 'red', 'spending'
  UNION ALL SELECT 'Eating Out', 'teal', 'spending'
  UNION ALL SELECT 'Going Out', 'green', 'spending'
  UNION ALL SELECT 'Transport', 'orange', 'spending'
  UNION ALL SELECT 'Subscriptions', 'yellow', 'spending'
  UNION ALL SELECT 'Travel', 'purple', 'spending'
  UNION ALL SELECT 'Discretionary', 'pink', 'spending'
) AS v
WHERE NOT EXISTS (SELECT 1 FROM categories c WHERE c.name = v.name COLLATE NOCASE);
