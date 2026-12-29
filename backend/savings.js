import db from './db.js'
import { previousMonth } from './months.js'
import { BASE_CURRENCY, getRate } from './exchangeRates.js'
import { httpError } from './httpError.js'

const toCents = (amount) => Math.round(amount * 100) / 100

// `amount` is the total in euros, `parts` what it was made of when some of it is in
// another currency (null when it was only euros).
export function getSavingsStart() {
  const row = db.prepare("SELECT month, amount, parts FROM savings_entries WHERE type = 'start'").get()
  return row ? { ...row, parts: row.parts ? JSON.parse(row.parts) : null } : null
}

// What the household has today, across all accounts and savings, without investments.
// It belongs to the latest finished month: that month's net saved already shaped it,
// so it's shown but not added on top.
// amounts: euros as a number, or an amount per currency: { EUR: 20000, GBP: 500 }
export async function setSavingsStart(amounts) {
  const perCurrency = typeof amounts === 'object' && amounts !== null ? amounts : { [BASE_CURRENCY]: amounts }
  const existing = getSavingsStart()
  const parts = []
  for (const [currency, amount] of Object.entries(perCurrency)) {
    if (typeof amount !== 'number' || !Number.isFinite(amount)) throw httpError(400, 'Enter an amount')
    // Correcting the figure keeps the rate it was first converted with
    const rate = currency === BASE_CURRENCY ? 1 : existing?.parts?.find((p) => p.currency === currency)?.rate ?? (await getRate(currency))?.rate
    if (!rate) throw httpError(400, `There’s no exchange rate for ${currency} yet. Enter one first.`)
    parts.push({ currency, amount: toCents(amount), rate })
  }
  if (parts.length === 0) throw httpError(400, 'Enter an amount')

  const total = toCents(parts.reduce((sum, p) => sum + p.amount * p.rate, 0))
  const partsJson = parts.some((p) => p.currency !== BASE_CURRENCY) ? JSON.stringify(parts) : null
  if (existing) {
    db.prepare("UPDATE savings_entries SET amount = ?, parts = ? WHERE type = 'start'").run(total, partsJson)
  } else {
    db.prepare("INSERT INTO savings_entries (month, type, amount, parts) VALUES (?, 'start', ?, ?)").run(previousMonth(), total, partsJson)
  }
  return getSavingsStart()
}
