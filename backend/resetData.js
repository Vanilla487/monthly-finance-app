import db from './db.js'

// Clears everything except rules. Categories stay too, because every rule points to
// one. Salary categories belong to a person, so they go unless a rule uses them.
export function resetData() {
  const count = (table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n
  const removed = {
    transactions: count('transactions'),
    statements: count('statements'),
    accounts: count('accounts'),
    people: count('members')
  }
  db.transaction(() => {
    db.exec(`
      DELETE FROM transactions;
      DELETE FROM statements;
      DELETE FROM accounts;
      DELETE FROM categories
        WHERE member_id IS NOT NULL AND id NOT IN (SELECT category_id FROM rules);
      UPDATE categories SET member_id = NULL;
      DELETE FROM members;
      DELETE FROM savings_entries;
      DELETE FROM app_settings;
    `)
  })()
  return { removed, kept: { rules: count('rules'), categories: count('categories') } }
}
