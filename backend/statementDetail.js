import { getStatementById, isLatestStatement } from './statements.js'
import { getAccountById, getAccountByIban } from './accounts.js'
import { getTransactionsByStatement } from './transactions.js'
import { BASE_CURRENCY, getRate, monthEnd, toDay } from './exchangeRates.js'
import { getWeekBuckets } from './weekBuckets.js'
import { spendingAmount, incomeAmount, countsAsSpending, accountNet } from './moneyFlow.js'

export async function buildStatementDetail(statementId) {
  const statement = getStatementById(statementId)
  if (!statement) {
    const err = new Error(`No statement found with id: ${statementId}`)
    err.statusCode = 404
    throw err
  }

  const account = getAccountById(statement.account_id)
  const currency = account?.currency ?? BASE_CURRENCY
  const rate = await getRate(currency, monthEnd(statement.month))
  // The newest balance is what the account is worth now, so it follows today's rate
  const balanceDay = isLatestStatement(statement) ? toDay() : monthEnd(statement.month)
  const balanceRate = await getRate(currency, balanceDay)
  const transactions = getTransactionsByStatement(statementId)

  // total = spending (refunds already netted off); totalIn = money received
  const total = transactions.reduce((sum, t) => sum + spendingAmount(t), 0)
  const totalIn = transactions.reduce((sum, t) => sum + incomeAmount(t), 0)

  // net = the account's balance change: every movement, transfers included
  const net = transactions.reduce((sum, t) => sum + accountNet(t), 0)

  const totalsByCategory = {}
  for (const t of transactions.filter(countsAsSpending)) {
    const key = t.category_id ?? 'uncategorized'
    if (!totalsByCategory[key]) {
      totalsByCategory[key] = {
        categoryId: t.category_id ?? null,
        name: t.category_name ?? 'Uncategorized',
        color: t.category_color ?? 'grey',
        total: 0
      }
    }
    totalsByCategory[key].total += spendingAmount(t)
  }

  const categoryTotals = Object.values(totalsByCategory).map((c) => ({
    ...c,
    percentage: total > 0 ? (c.total / total) * 100 : 0
  }))

  const [year, month] = statement.month.split('-').map(Number)
  const weeks = getWeekBuckets(year, month)

  return {
    statement: {
      id: statement.id,
      accountId: statement.account_id,
      month: statement.month,
      fileName: statement.file_name,
      bankType: account?.bank_type,
      customName: account?.custom_name,
      ownerName: account?.owner_name ?? null,
      total,
      totalIn,
      net,
      currency,
      closingBalance: statement.closing_balance,
      // Euros for one unit, see getRate. rate: at the end of the month
      rate,
      balanceRate,
      balanceDay
    },
    categoryTotals,
    weeks,
    transactions: transactions.map((t) => {
      const other = getAccountByIban(t.counterparty_iban)
      return {
        id: t.id,
        date: t.date,
        rawDescription: t.raw_description,
        displayName: t.display_name,
        amount: t.amount,
        direction: t.direction,
        isRefund: !!t.is_refund,
        isManual: !!t.is_manual,
        categoryId: t.category_id,
        categoryName: t.category_name,
        categoryColor: t.category_color,
        categoryKind: t.category_kind,
        counterpartyIban: t.counterparty_iban,
        spaceName: t.space_name,
        ruleId: t.rule_id,
        matchedBy: t.matched_by,
        // Set when the other side is one of the household's own accounts
        ownAccountName: other && other.id !== statement.account_id ? other.custom_name : null
      }
    })
  }
}
