import db from './db.js'
import { SPENDING_SQL } from './moneyFlow.js'

const MAX_MONTHS = 6
const MIN_MONTHS = 3

// Average spending per category over the latest months before `month` that have
// statements: { [categoryId]: euros }, or null while there are too few to compare with.
// A month without spending in a category counts as zero. With accountId, only that
// account's statements count; without it, the whole household's.
export function getCategoryAverages(month, accountId = null) {
  const months = db
    .prepare(
      `SELECT DISTINCT month FROM statements
       WHERE month < @month AND (@accountId IS NULL OR account_id = @accountId)
       ORDER BY month DESC LIMIT ${MAX_MONTHS}`
    )
    .all({ month, accountId })
    .map((row) => row.month)
  if (months.length < MIN_MONTHS) return null

  const totals = db
    .prepare(
      `SELECT transactions.category_id AS categoryId, SUM(${SPENDING_SQL}) AS total
       FROM transactions
       JOIN statements ON statements.id = transactions.statement_id
       JOIN categories ON categories.id = transactions.category_id
       WHERE statements.month >= @first AND statements.month < @month
         AND (@accountId IS NULL OR statements.account_id = @accountId)
         AND categories.kind = 'spending'
       GROUP BY transactions.category_id`
    )
    .all({ first: months.at(-1), month, accountId })
  return Object.fromEntries(totals.map((t) => [t.categoryId, t.total / months.length]))
}
