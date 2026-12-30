import { getAllStatements } from './statements.js'
import { getAccountById } from './accounts.js'
import { getTransactionsByStatement } from './transactions.js'
import { toView } from './statementDetail.js'
import { buildMonthOverview } from './monthOverview.js'
import { getWeekBuckets } from './weekBuckets.js'
import { incomeAmount, spendingAmount } from './moneyFlow.js'
import { getCategoryAverages } from './categoryAverages.js'
import { httpError } from './httpError.js'

const statementsIn = (month) => getAllStatements().filter((s) => s.month === month)

export const statementIdsIn = (month) => statementsIn(month).map((s) => s.id)

// One month across every account. Transfers are left out completely: money moved
// between the household's own accounts never entered or left it.
export function buildMonthDetail(month) {
  const statements = statementsIn(month)
  if (statements.length === 0) throw httpError(404, `No statements for ${month}`)

  const rows = statements
    .flatMap((statement) => {
      const account = getAccountById(statement.account_id)
      return getTransactionsByStatement(statement.id).map((t) => ({ t, account }))
    })
    .filter(({ t }) => t.category_kind !== 'transfer')
    .sort((a, b) => a.t.date.localeCompare(b.t.date))

  const total = (amountOf) => rows.reduce((sum, { t }) => sum + amountOf(t), 0)
  const income = total(incomeAmount)
  const outgoing = total(spendingAmount)
  const { uploaded, total: expected } = buildMonthOverview().find((m) => m.month === month)
  const [year, m] = month.split('-').map(Number)

  return {
    month,
    uploaded,
    expected,
    income,
    outgoing,
    net: income - outgoing,
    averages: getCategoryAverages(month),
    weeks: getWeekBuckets(year, m),
    transactions: rows.map(({ t, account }) => ({
      ...toView(t, account.id),
      accountName: account.custom_name,
      bankType: account.bank_type
    }))
  }
}
