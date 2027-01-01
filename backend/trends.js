import db from './db.js'
import { SPENDING_SQL, INCOME_SQL } from './moneyFlow.js'
import { shiftMonth } from './months.js'
import { getSavingsStart } from './savings.js'
import { getAllCategories } from './categories.js'
import { getSetting, setSetting } from './settings.js'
import { httpError } from './httpError.js'

const PINS_KEY = 'trends_pins'
export const MAX_PINS = 3

const INVESTED_SQL =
  `CASE WHEN categories.kind = 'invested' THEN CASE WHEN transactions.direction = 'in' THEN -transactions.amount ELSE transactions.amount END ELSE 0 END`

// Every month from the first statement to the last, oldest first, counted as in the
// Month view. A month in between without statements stays in, with hasStatements false,
// so charts keep their place in time and averages can skip it.
export function buildTrends() {
  const uploaded = new Set(db.prepare('SELECT DISTINCT month FROM statements ORDER BY month').all().map((s) => s.month))
  const rows = db
    .prepare(
      `SELECT statements.month, transactions.category_id AS categoryId, categories.kind,
         SUM(${SPENDING_SQL}) AS spending, SUM(${INCOME_SQL}) AS income, SUM(${INVESTED_SQL}) AS invested
       FROM transactions
       JOIN statements ON statements.id = transactions.statement_id
       LEFT JOIN categories ON categories.id = transactions.category_id
       GROUP BY statements.month, transactions.category_id`
    )
    .all()

  const months = monthRange([...uploaded]).map((month) => {
    const inMonth = rows.filter((r) => r.month === month)
    const total = (key) => inMonth.reduce((sum, r) => sum + r[key], 0)
    const income = total('income')
    const outgoing = total('spending')
    return {
      month,
      hasStatements: uploaded.has(month),
      income,
      outgoing,
      net: income - outgoing,
      invested: total('invested'),
      spending: Object.fromEntries(
        inMonth
          .filter((r) => r.categoryId === null || r.kind === 'spending')
          .map((r) => [r.categoryId ?? 'uncategorized', r.spending])
      )
    }
  })

  return {
    months: withSavings(months),
    savingsStart: getSavingsStart(),
    categories: getAllCategories()
      .filter((c) => c.kind === 'spending')
      .map(({ id, name, color }) => ({ id, name, color })),
    pins: getPins()
  }
}

function monthRange(uploaded) {
  const months = []
  for (let m = uploaded[0]; m && m <= uploaded.at(-1); m = shiftMonth(m, 1)) months.push(m)
  return months
}

// savings = previous + net − invested. The starting figure already includes its own
// month, so that month isn't added; before it there's no figure (null).
function withSavings(months) {
  const start = getSavingsStart()
  let savings = start?.amount
  return months.map((m) => {
    if (!start || m.month < start.month) return { ...m, savings: null }
    if (m.month > start.month) savings += m.net - m.invested
    return { ...m, savings }
  })
}

const spendingIds = () => new Set(getAllCategories().filter((c) => c.kind === 'spending').map((c) => c.id))

// Categories kept large and first on Trends, in the order they were pinned. One set for
// the household. Categories deleted since are left out.
function getPins() {
  const spending = spendingIds()
  return JSON.parse(getSetting(PINS_KEY) ?? '[]').filter((id) => spending.has(id))
}

export function savePins(categoryIds) {
  if (!Array.isArray(categoryIds)) throw httpError(400, 'categoryIds array is required')
  const ids = [...new Set(categoryIds)]
  if (ids.length > MAX_PINS) throw httpError(400, `You can pin up to ${MAX_PINS} categories`)
  const spending = spendingIds()
  if (!ids.every((id) => spending.has(id))) throw httpError(400, 'Only spending categories can be pinned')
  setSetting(PINS_KEY, JSON.stringify(ids))
  return ids
}
