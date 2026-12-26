import { getAllStatements } from './statements.js'
import { getAllAccounts } from './accounts.js'
import { isValidBankType } from './bankRegistry.js'
import { previousMonth } from './months.js'

// SQLite's CURRENT_TIMESTAMP is UTC without a marker
const parseTimestamp = (value) => new Date(`${value.replace(' ', 'T')}Z`)

// Everything the home screen needs: one entry per month with data, plus the latest
// finished month even when it's empty. Newest first, never the current month unless
// it already has data. Each month lists its accounts, uploaded or not.
export function buildMonthOverview(today = new Date()) {
  const accounts = getAllAccounts()
  const statements = getAllStatements()
  const latest = previousMonth(today)
  const months = [...new Set([latest, ...statements.map((s) => s.month)])].sort().reverse()

  return months.map((month) => {
    const slots = accounts
      .map((account) => ({
        account,
        statement: statements.find((s) => s.month === month && s.account_id === account.id)
      }))
      .filter(({ account, statement }) => statement || isExpected(account, month))
      .map(({ account, statement }) => ({
        accountId: account.id,
        accountName: account.custom_name,
        ownerName: account.owner_name,
        bankType: account.bank_type,
        statementId: statement?.id ?? null,
        net: statement?.net ?? 0,
        uncategorizedCount: statement?.uncategorized_count ?? 0,
        categoryBreakdown: statement?.categoryBreakdown ?? []
      }))

    return {
      month,
      uploaded: slots.filter((s) => s.statementId).length,
      total: slots.length,
      accounts: slots
    }
  })
}

// An account added later isn't "missing" from months before it existed, and banks
// that can no longer be imported are never missing.
function isExpected(account, month) {
  return isValidBankType(account.bank_type) && month >= previousMonth(parseTimestamp(account.created_at))
}
