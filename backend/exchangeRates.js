import db from './db.js'

// Exchange rates to euros, the only currency Monthly keeps amounts in. They come from
// frankfurter.dev (free, no key, rates of central banks). Only the currency and the day
// are sent.
export const BASE_CURRENCY = 'EUR'

const API_URL = 'https://api.frankfurter.dev/v2/rate'
const TIMEOUT_MS = 5000

// The last day of a "YYYY-MM" month, as "YYYY-MM-DD"
export function monthEnd(month) {
  const [year, m] = month.split('-').map(Number)
  return `${month}-${new Date(year, m, 0).getDate()}`
}

export function isValidRate(rate) {
  return typeof rate === 'number' && Number.isFinite(rate) && rate > 0
}

async function fetchRate(currency, day) {
  try {
    const response = await fetch(`${API_URL}/${currency.toLowerCase()}/${BASE_CURRENCY.toLowerCase()}?date=${day}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS)
    })
    if (!response.ok) throw new Error(`Status ${response.status}`)
    const { rate } = await response.json()
    if (!isValidRate(rate)) throw new Error('No rate in the reply')
    return rate
  } catch (err) {
    console.warn(`Couldn’t get the ${currency} exchange rate: ${err.message}`)
    return null
  }
}

// Euros for one unit of the currency on that day, or null when it can't be fetched.
// Saved the first time, so uploading a month again gives the same amounts.
export async function getRate(currency, day) {
  const saved = db.prepare('SELECT rate FROM exchange_rates WHERE currency = ? AND as_of = ?').get(currency, day)
  if (saved) return saved.rate
  const rate = await fetchRate(currency, day)
  if (rate !== null) {
    db.prepare("INSERT OR REPLACE INTO exchange_rates (currency, as_of, rate, source) VALUES (?, ?, ?, 'api')").run(currency, day, rate)
  }
  return rate
}
