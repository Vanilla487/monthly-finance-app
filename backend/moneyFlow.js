// How a stored transaction counts towards a month's totals, by its category's kind.
//
//   kind 'transfer' or 'invested'   -> neither spending nor income
//   direction 'out'                 -> spending (+amount), also when uncategorised
//   direction 'in', marked refund   -> reduces spending (-amount), under its category
//   direction 'in', not a refund    -> income
//
// The account's own balance change (accountNet) is different: it's every movement in
// minus every movement out, transfers included.
//
// Kept in one place so the home screen (SQL) and statement detail (JS) agree.

const NEUTRAL_KINDS = ['transfer', 'invested']

export function isNeutral(txn) {
  return NEUTRAL_KINDS.includes(txn.category_kind)
}

export function spendingAmount(txn) {
  if (!countsAsSpending(txn)) return 0
  return txn.direction === 'in' ? -txn.amount : txn.amount
}

export function incomeAmount(txn) {
  return txn.direction === 'in' && !txn.is_refund && !isNeutral(txn) ? txn.amount : 0
}

export function countsAsSpending(txn) {
  return !isNeutral(txn) && (txn.direction !== 'in' || !!txn.is_refund)
}

export function accountNet(txn) {
  return txn.direction === 'in' ? txn.amount : -txn.amount
}

// Money coming back in under a spending category is a refund.
export function isRefundFor(direction, categoryKind) {
  return direction === 'in' && categoryKind === 'spending'
}

// SQL equivalents. Queries must LEFT JOIN categories on transactions.category_id.
const NOT_NEUTRAL_SQL = "COALESCE(categories.kind, 'spending') NOT IN ('transfer', 'invested')"
export const COUNTS_AS_SPENDING_SQL =
  `(${NOT_NEUTRAL_SQL} AND (transactions.direction = 'out' OR transactions.is_refund = 1))`
export const SPENDING_SQL =
  `CASE WHEN ${COUNTS_AS_SPENDING_SQL} THEN CASE WHEN transactions.direction = 'in' THEN -transactions.amount ELSE transactions.amount END ELSE 0 END`
export const INCOME_SQL =
  `CASE WHEN transactions.direction = 'in' AND transactions.is_refund = 0 AND ${NOT_NEUTRAL_SQL} THEN transactions.amount ELSE 0 END`
export const ACCOUNT_NET_SQL =
  "CASE WHEN transactions.direction = 'in' THEN transactions.amount ELSE -transactions.amount END"
