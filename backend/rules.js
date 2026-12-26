import db from './db.js'
import { normalizeIban } from './iban.js'
import { httpError } from './httpError.js'

const DIRECTIONS = ['out', 'in', 'any']

// A rule matches on description text, on the other side's IBAN, or on both.
function validate({ substring, displayName, categoryId, direction = 'any', counterpartyIban }) {
  const text = String(substring ?? '').trim()
  const iban = normalizeIban(counterpartyIban)
  if (!text && !iban) throw httpError(400, 'A rule needs text or an IBAN to match on')
  if (!displayName || !categoryId) throw httpError(400, 'displayName and categoryId are required')
  if (!DIRECTIONS.includes(direction)) throw httpError(400, "direction must be 'out', 'in' or 'any'")
  if (!db.prepare('SELECT 1 FROM categories WHERE id = ?').get(categoryId)) {
    throw httpError(400, `No category found with id: ${categoryId}`)
  }
  return [text, displayName, categoryId, direction, iban]
}

export function createRule(input) {
  const result = db
    .prepare('INSERT INTO rules (substring, display_name, category_id, direction, counterparty_iban) VALUES (?, ?, ?, ?, ?)')
    .run(...validate(input))
  return getRuleById(result.lastInsertRowid)
}

export function getRuleById(id) {
  return db.prepare('SELECT * FROM rules WHERE id = ?').get(id)
}

export function getAllRules() {
  return db
    .prepare(
      `SELECT rules.*, categories.name AS category_name, categories.color AS category_color,
              categories.kind AS category_kind
       FROM rules
       JOIN categories ON categories.id = rules.category_id
       ORDER BY rules.created_at DESC`
    )
    .all()
}

// Direction and IBAN keep their current value when they aren't passed.
export function updateRule(id, input) {
  const existing = getRuleById(id)
  if (!existing) return undefined
  const values = validate({
    ...input,
    direction: input.direction ?? existing.direction,
    counterpartyIban: input.counterpartyIban === undefined ? existing.counterparty_iban : input.counterpartyIban
  })
  db.prepare(
    'UPDATE rules SET substring = ?, display_name = ?, category_id = ?, direction = ?, counterparty_iban = ? WHERE id = ?'
  ).run(...values, id)
  return getRuleById(id)
}

export function deleteRule(id) {
  db.prepare('DELETE FROM rules WHERE id = ?').run(id)
}

export function ruleMatches(rule, { rawDescription, direction, counterpartyIban }) {
  if (rule.direction !== 'any' && rule.direction !== direction) return false
  if (rule.counterparty_iban && rule.counterparty_iban !== counterpartyIban) return false
  return rawDescription.toUpperCase().includes(rule.substring.toUpperCase())
}

// An IBAN match is stricter than text, so it wins; then the longest text wins.
export function findMatchingRule(txn, rules = getAllRules()) {
  const matches = rules.filter((rule) => ruleMatches(rule, txn))
  matches.sort(
    (a, b) =>
      Number(!!b.counterparty_iban) - Number(!!a.counterparty_iban) ||
      b.substring.length - a.substring.length
  )
  return matches[0] ?? null
}
