import db from './db.js'
import { httpError } from './httpError.js'

// Exchange rates to euros, the household's currency. They come from frankfurter.dev
// (free, no key, rates of central banks). Only the currency and the day are sent.
export const BASE_CURRENCY = 'EUR'

const API_URL = 'https://api.frankfurter.dev/v2/rate'
const TIMEOUT_MS = 3000
// After a failed request, wait before trying again so being offline doesn't slow the app
const RETRY_AFTER_MS = 5 * 60 * 1000
let failedAt = -Infinity

export function toDay(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}

function save(currency, asOf, rate, source) {
  db.prepare(
    `INSERT INTO exchange_rates (currency, as_of, rate, source) VALUES (?, ?, ?, ?)
     ON CONFLICT (currency, as_of) DO UPDATE SET rate = excluded.rate, source = excluded.source`
  ).run(currency, asOf, rate, source)
}

async function fetchRate(currency, asOf) {
  if (Date.now() - failedAt < RETRY_AFTER_MS) return null
  try {
    const response = await fetch(`${API_URL}/${currency.toLowerCase()}/${BASE_CURRENCY.toLowerCase()}?date=${asOf}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS)
    })
    if (!response.ok) throw new Error(`Status ${response.status}`)
    const { rate } = await response.json()
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) throw new Error('No rate in the reply')
    return rate
  } catch (err) {
    failedAt = Date.now()
    console.warn(`Couldn’t get the ${currency} exchange rate: ${err.message}`)
    return null
  }
}

const toRate = (row, exact) => ({ rate: row.rate, date: row.as_of, exact, isManual: row.source === 'manual' })

export function getSavedRate(currency, asOf) {
  const row = db.prepare('SELECT * FROM exchange_rates WHERE currency = ? AND as_of = ?').get(currency, asOf)
  return row ? toRate(row, true) : null
}

// { rate, date, exact, isManual }, or null for euros and when nothing is known at all.
// `exact` is false when it's a saved rate from another day, because the real one couldn't
// be fetched; it's tried again next time. Never throws.
export async function getRate(currency, asOf = toDay()) {
  if (currency === BASE_CURRENCY) return null
  const saved = getSavedRate(currency, asOf)
  if (saved) return saved

  const fetched = await fetchRate(currency, asOf)
  if (fetched !== null) {
    save(currency, asOf, fetched, 'api')
    return getSavedRate(currency, asOf)
  }
  // The last one before that day, or else the first one after it
  const nearest =
    db.prepare('SELECT * FROM exchange_rates WHERE currency = ? AND as_of < ? ORDER BY as_of DESC').get(currency, asOf) ??
    db.prepare('SELECT * FROM exchange_rates WHERE currency = ? AND as_of > ? ORDER BY as_of ASC').get(currency, asOf)
  return nearest ? toRate(nearest, false) : null
}

export function setManualRate(currency, rate, asOf = toDay()) {
  if (!/^[A-Z]{3}$/.test(currency) || currency === BASE_CURRENCY) throw httpError(400, `No rate needed for: ${currency}`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw httpError(400, 'Pick a day for the exchange rate')
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
    throw httpError(400, 'Enter an exchange rate above zero')
  }
  save(currency, asOf, rate, 'manual')
  return getSavedRate(currency, asOf)
}

// Today's rate for every currency the household has an account in: { GBP: { rate, date, exact } }
export async function getLatestRates() {
  const currencies = db.prepare('SELECT DISTINCT currency FROM accounts WHERE currency <> ?').pluck().all(BASE_CURRENCY)
  return Object.fromEntries(await Promise.all(currencies.map(async (c) => [c, await getRate(c)])))
}

export function monthEnd(month) {
  const [year, m] = month.split('-').map(Number)
  return toDay(new Date(year, m, 0))
}

// For tests
export function forgetFailure() {
  failedAt = -Infinity
}
