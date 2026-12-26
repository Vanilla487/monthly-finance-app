import './testSetup.js'
import './migrate.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import db from './db.js'
import { saveMembers } from './members.js'
import { createAccount } from './accounts.js'
import { createRule, getAllRules } from './rules.js'
import { getAllCategories } from './categories.js'
import { commitStatement } from './statementCommit.js'
import { setSavingsStart } from './savings.js'
import { setSetting } from './settings.js'
import { resetData } from './resetData.js'

const count = (table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n
const byName = (name) => getAllCategories().filter((c) => c.name === name)

test('reset keeps rules and their categories, and clears the rest', () => {
  const [ana] = saveMembers([{ name: 'Ana' }, { name: 'Ben' }])
  const account = createAccount({ bankType: 'n26', customName: 'Main', memberId: ana.id })
  const rule = createRule({ substring: 'ACME', displayName: 'Acme', categoryId: byName('Salary · Ana')[0].id })
  createRule({ substring: 'REWE', displayName: 'Rewe', categoryId: byName('Groceries')[0].id })
  commitStatement({
    accountId: account.id,
    month: '2026-06',
    transactions: [{ date: '2026-06-01', rawDescription: 'ACME', amount: 1, direction: 'in', categoryId: rule.category_id, ruleId: rule.id }]
  })
  setSavingsStart(100)
  setSetting('setup_completed', '1')

  resetData()

  for (const table of ['transactions', 'statements', 'accounts', 'members', 'savings_entries', 'app_settings']) {
    assert.equal(count(table), 0, table)
  }
  assert.equal(getAllRules().length, 2)
  assert.equal(byName('Salary · Ana').length, 1, 'kept for its rule')
  assert.equal(byName('Salary · Ben').length, 0)

  // Adding the person again picks their salary category back up instead of doubling it
  const [again] = saveMembers([{ name: 'Ana' }])
  assert.deepEqual(byName('Salary · Ana').map((c) => c.member_id), [again.id])
})
