import db from './db.js'
import { previousMonth } from './months.js'
import { httpError } from './httpError.js'

export function getSavingsStart() {
  return db.prepare("SELECT month, amount FROM savings_entries WHERE type = 'start'").get() ?? null
}

// What the household has today, across all accounts and savings, without investments.
// It belongs to the latest finished month: that month's net saved already shaped it,
// so it's shown but not added on top.
export function setSavingsStart(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) throw httpError(400, 'Enter an amount')
  const rounded = Math.round(amount * 100) / 100
  const existing = getSavingsStart()
  if (existing) {
    db.prepare("UPDATE savings_entries SET amount = ? WHERE type = 'start'").run(rounded)
  } else {
    db.prepare("INSERT INTO savings_entries (month, type, amount) VALUES (?, 'start', ?)").run(previousMonth(), rounded)
  }
  return getSavingsStart()
}
