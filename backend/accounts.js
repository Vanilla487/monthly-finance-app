import db from './db.js'
import { isValidBankType, getBankCurrency } from './bankRegistry.js'
import { getMemberById } from './members.js'
import { normalizeIban, isValidIban } from './iban.js'
import { httpError } from './httpError.js'

const SELECT = `
  SELECT accounts.*, members.name AS owner_name
  FROM accounts
  LEFT JOIN members ON members.id = accounts.member_id`

function validate({ bankType, customName, iban, memberId, currency }, currentId = null) {
  if (!isValidBankType(bankType)) throw httpError(400, `Invalid bank type: ${bankType}`)

  const name = String(customName ?? '').trim()
  if (!name) throw httpError(400, 'Enter a name for the account')

  const cleanIban = normalizeIban(iban)
  if (cleanIban) {
    if (!isValidIban(cleanIban)) throw httpError(400, 'That IBAN doesn’t look right. Check it for typos.')
    const taken = getAccountByIban(cleanIban)
    if (taken && taken.id !== currentId) {
      throw httpError(400, `“${taken.custom_name}” already uses that IBAN`)
    }
  }

  if (memberId != null && !getMemberById(memberId)) {
    throw httpError(400, `No person found with id: ${memberId}`)
  }

  return { bankType, name, iban: cleanIban, memberId: memberId ?? null, currency: currency || getBankCurrency(bankType) }
}

export function createAccount(input) {
  const a = validate(input)
  const result = db
    .prepare('INSERT INTO accounts (bank_type, custom_name, iban, member_id, currency) VALUES (?, ?, ?, ?, ?)')
    .run(a.bankType, a.name, a.iban, a.memberId, a.currency)
  return getAccountById(result.lastInsertRowid)
}

// Only the fields that are passed change.
export function updateAccount(id, changes) {
  const existing = getAccountById(id)
  if (!existing) throw httpError(404, `No account found with id: ${id}`)
  const pick = (key, current) => (changes[key] === undefined ? current : changes[key])
  const bankType = pick('bankType', existing.bank_type)
  const hasStatements = db.prepare('SELECT 1 FROM statements WHERE account_id = ?').get(id)
  if (hasStatements && bankType !== existing.bank_type) {
    throw httpError(409, 'The bank can’t be changed once the account has statements')
  }
  const a = validate(
    {
      bankType,
      customName: pick('customName', existing.custom_name),
      iban: pick('iban', existing.iban),
      memberId: pick('memberId', existing.member_id),
      // Another bank can mean another currency
      currency: changes.currency ?? (bankType === existing.bank_type ? existing.currency : getBankCurrency(bankType))
    },
    existing.id
  )
  db.prepare('UPDATE accounts SET bank_type = ?, custom_name = ?, iban = ?, member_id = ?, currency = ? WHERE id = ?')
    .run(a.bankType, a.name, a.iban, a.memberId, a.currency, existing.id)
  return getAccountById(existing.id)
}

export function deleteAccount(id) {
  const existing = getAccountById(id)
  if (!existing) throw httpError(404, `No account found with id: ${id}`)
  const statements = db.prepare('SELECT COUNT(*) AS n FROM statements WHERE account_id = ?').get(id).n
  if (statements > 0) {
    throw httpError(409, `“${existing.custom_name}” has ${statements} statement(s). Delete those first.`)
  }
  db.prepare('DELETE FROM accounts WHERE id = ?').run(id)
}

export function getAccountById(id) {
  return db.prepare(`${SELECT} WHERE accounts.id = ?`).get(id)
}

export function getAccountByIban(iban) {
  return iban ? db.prepare(`${SELECT} WHERE accounts.iban = ?`).get(iban) : undefined
}

export function getAllAccounts() {
  return db.prepare(`${SELECT} ORDER BY accounts.id ASC`).all()
}
