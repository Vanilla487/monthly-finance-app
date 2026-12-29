import { getAllStatements } from './statements.js'
import { getAllAccounts } from './accounts.js'
import { BASE_CURRENCY, getSavedRate, monthEnd } from './exchangeRates.js'
import { isValidBankType } from './bankRegistry.js'
import { previousMonth, shiftMonth } from './months.js'

const UPLOAD_MONTHS = 24

// SQLite's CURRENT_TIMESTAMP is UTC without a marker
const parseTimestamp = (value) => new Date(`${value.replace(' ', 'T')}Z`)

const newestFirst = (months) => [...new Set(months)].sort().reverse()

// For the home screen: one entry per month with data, plus the latest finished month
// even when it's empty. Newest first. Each lists its accounts, uploaded or not.
// latestRates: today's exchange rates, see getLatestRates
export function buildMonthOverview(today = new Date(), latestRates = {}) {
  const accounts = getAllAccounts()
  const statements = getAllStatements()
  return newestFirst([previousMonth(today), ...statements.map((s) => s.month)]).map((month) =>
    monthEntry(month, accounts, statements, (account, inMonth) => isMissing(account, month, inMonth), latestRates)
  )
}

// For the upload page: the finished months to choose from, with every account that can
// be imported. Months with data stay in the list however old they are.
export function buildUploadMonths(today = new Date()) {
  const accounts = getAllAccounts()
  const statements = getAllStatements()
  const latest = previousMonth(today)
  const recent = Array.from({ length: UPLOAD_MONTHS }, (_, i) => shiftMonth(latest, -i))
  return newestFirst([...recent, ...statements.map((s) => s.month)]).map((month) =>
    monthEntry(month, accounts, statements, (account) => isValidBankType(account.bank_type))
  )
}

function monthEntry(month, accounts, statements, includeWithoutStatement, latestRates = {}) {
  const inMonth = statements.filter((s) => s.month === month)
  const slots = accounts
    .map((account) => ({ account, statement: inMonth.find((s) => s.account_id === account.id) }))
    .filter(({ account, statement }) => statement || includeWithoutStatement(account, inMonth))
    .map(({ account, statement }) => ({
      accountId: account.id,
      accountName: account.custom_name,
      ownerName: account.owner_name,
      bankType: account.bank_type,
      statementId: statement?.id ?? null,
      currency: account.currency,
      net: statement?.net ?? 0,
      closingBalance: statement?.closing_balance ?? null,
      balanceInEuros: balanceInEuros(statement, statements, latestRates),
      uncategorizedCount: statement?.uncategorized_count ?? 0,
      categoryBreakdown: statement?.categoryBreakdown ?? []
    }))

  return {
    month,
    uploaded: slots.filter((s) => s.statementId).length,
    total: slots.length,
    accounts: slots
  }
}

// For accounts in another currency. The newest balance is what the account is worth now,
// so it follows today's rate; older ones keep the rate from the end of their month.
function balanceInEuros(statement, statements, latestRates) {
  if (!statement || statement.closing_balance === null || statement.currency === BASE_CURRENCY) return null
  const isLatest = !statements.some((s) => s.account_id === statement.account_id && s.month > statement.month)
  const rate = isLatest ? latestRates[statement.currency] : getSavedRate(statement.currency, monthEnd(statement.month))
  return rate ? statement.closing_balance * rate.rate : null
}

// An account added later isn't "missing" from months that were uploaded before it
// existed. It is when you go back and upload an older month once it's there. Banks that
// can no longer be imported are never missing.
function isMissing(account, month, inMonth) {
  if (!isValidBankType(account.bank_type)) return false
  return (
    month >= previousMonth(parseTimestamp(account.created_at)) ||
    inMonth.some((s) => s.created_at >= account.created_at)
  )
}
