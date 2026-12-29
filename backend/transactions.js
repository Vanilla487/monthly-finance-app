import db from './db.js'

export function createTransaction({
  statementId,
  date,
  rawDescription,
  displayName,
  amount,
  direction = 'out',
  isRefund = false,
  isManual = false,
  categoryId = null,
  ruleId = null,
  counterpartyIban = null,
  spaceName = null,
  matchedBy = null
}) {
  const stmt = db.prepare(
    `INSERT INTO transactions
     (statement_id, date, raw_description, display_name, amount, direction, is_refund, is_manual, category_id, rule_id, counterparty_iban, space_name, matched_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
  const result = stmt.run(
    statementId,
    date,
    rawDescription,
    displayName,
    amount,
    direction,
    isRefund ? 1 : 0,
    isManual ? 1 : 0,
    categoryId,
    ruleId,
    counterpartyIban,
    spaceName,
    matchedBy
  )
  return getTransactionById(result.lastInsertRowid)
}

export function getTransactionById(id) {
  return db.prepare('SELECT * FROM transactions WHERE id = ?').get(id)
}

export function getTransactionsByStatement(statementId) {
  return db
    .prepare(
      `SELECT transactions.*, categories.name AS category_name, categories.color AS category_color,
              categories.kind AS category_kind
       FROM transactions
       LEFT JOIN categories ON categories.id = transactions.category_id
       WHERE statement_id = ?
       ORDER BY date ASC`
    )
    .all(statementId)
}

// Sets both at once: whether incoming money is a refund follows from its category.
// The rule goes with it: a category picked by hand no longer comes from the old rule.
export function updateTransactionCategoryAndRefund(id, categoryId, isRefund, ruleId = null) {
  db.prepare('UPDATE transactions SET category_id = ?, is_refund = ?, rule_id = ?, matched_by = ? WHERE id = ?').run(
    categoryId,
    isRefund ? 1 : 0,
    ruleId,
    ruleId ? 'rule' : null,
    id
  )
  return getTransactionById(id)
}

export function updateTransactionRefund(id, isRefund) {
  db.prepare('UPDATE transactions SET is_refund = ? WHERE id = ?').run(isRefund ? 1 : 0, id)
  return getTransactionById(id)
}

export function deleteTransactionsByStatement(statementId) {
  db.prepare('DELETE FROM transactions WHERE statement_id = ?').run(statementId)
}

export function deleteTransaction(id) {
  const result = db.prepare('DELETE FROM transactions WHERE id = ?').run(id)
  return result.changes > 0
}
