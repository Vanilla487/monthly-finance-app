import { getAccountById, getAccountByIban } from './accounts.js'
import { getParserForBankType } from './bankRegistry.js'
import { filterToMonth } from './parsers/monthFilter.js'
import { findMatchingRule, getAllRules } from './rules.js'
import { getBuiltinCategory } from './categories.js'
import { previousMonth, monthLabel } from './months.js'
import { isRefundFor } from './moneyFlow.js'
import { BASE_CURRENCY, getRate, isValidRate, monthEnd } from './exchangeRates.js'
import { httpError } from './httpError.js'

function mostCommonMonth(transactions) {
  const counts = {}
  for (const txn of transactions) {
    const month = txn.date.slice(0, 7)
    counts[month] = (counts[month] || 0) + 1
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0]
}

// Some files say which account they're for. With the account's IBAN filled in, that shows
// when it's the wrong file.
function checkAccountNumber(account, parsed) {
  const number = parsed[0]?.accountNumber
  if (!number || !account.iban || account.iban.endsWith(number)) return
  throw httpError(
    400,
    `This file is for the account ending ${number.slice(-4)}, but ${account.custom_name} ends in ${account.iban.slice(-4)}. Pick the other account, or check the IBAN.`
  )
}

// Files in another currency become euros here, all at the rate of the month's last day.
// Nothing after this point knows about other currencies.
async function toEuros(transactions, currency, month, typedRate) {
  if (currency === BASE_CURRENCY) return { transactions, converted: null }
  const date = monthEnd(month)
  if (typedRate !== undefined && !isValidRate(typedRate)) throw httpError(400, 'Enter an exchange rate above zero')
  const rate = typedRate ?? (await getRate(currency, date))
  if (rate === null) {
    // The page then asks the user for it and sends the file again
    const err = httpError(422, `Couldn’t get the ${currency} exchange rate for ${date}`)
    err.needsRate = { currency, date }
    throw err
  }
  return {
    transactions: transactions.map((t) => ({ ...t, amount: Math.round(t.amount * rate * 100) / 100 })),
    converted: { currency, rate, date }
  }
}

export async function buildStatementPreview({ accountId, month, csvContent, exchangeRate }) {
  const account = getAccountById(accountId)
  if (!account) throw httpError(404, `No account found with id: ${accountId}`)

  const parsed = getParserForBankType(account.bank_type)(csvContent)
  checkAccountNumber(account, parsed)
  const fileMonth = mostCommonMonth(parsed)
  const effectiveMonth = month || fileMonth
  if (!effectiveMonth) throw httpError(400, 'This file has no transactions')
  if (effectiveMonth > previousMonth()) {
    throw httpError(400, `${monthLabel(effectiveMonth)} hasn’t finished yet. Upload it once the month is over.`)
  }

  const inMonth = filterToMonth(parsed, effectiveMonth)
  if (inMonth.length === 0) {
    const found = fileMonth ? ` The file is for ${monthLabel(fileMonth)}.` : ''
    throw httpError(400, `This file has no transactions in ${monthLabel(effectiveMonth)}.${found}`)
  }

  const { transactions: inEuros, converted } = await toEuros(inMonth, account.currency, effectiveMonth, exchangeRate)
  const rules = getAllRules()
  const transfer = getBuiltinCategory('transfer')

  const transactions = inEuros.map((txn) => {
    const direction = txn.isOutflow ? 'out' : 'in'
    const counterpartyIban = txn.counterpartyIban ?? null
    const ownAccount = getAccountByIban(counterpartyIban)
    const rule = findMatchingRule({ rawDescription: txn.rawDescription, direction, counterpartyIban }, rules)
    // The user's own rules come first. Without one, moves between the household's own
    // accounts and pots are Transfers.
    const isOwnMove = !rule && (txn.isInternalTransfer || (ownAccount && ownAccount.id !== account.id))
    const category = rule
      ? { id: rule.category_id, name: rule.category_name, color: rule.category_color, kind: rule.category_kind }
      : isOwnMove
        ? transfer
        : null

    return {
      date: txn.date,
      rawDescription: txn.rawDescription,
      displayName: txn.displayName ?? txn.rawDescription,
      amount: txn.amount,
      direction,
      isRefund: isRefundFor(direction, category?.kind),
      counterpartyIban,
      spaceName: txn.spaceName ?? null,
      // Set when the other side is one of the household's accounts, so the review can
      // warn if it's not categorised as a Transfer.
      ownAccountName: ownAccount && ownAccount.id !== account.id ? ownAccount.custom_name : null,
      categoryId: category?.id ?? null,
      categoryName: category?.name ?? null,
      categoryColor: category?.color ?? null,
      categoryKind: category?.kind ?? null,
      ruleId: rule?.id ?? null,
      matchedBy: rule ? 'rule' : isOwnMove ? 'own-account' : null
    }
  })

  return { accountId: account.id, month: effectiveMonth, converted, transactions }
}
