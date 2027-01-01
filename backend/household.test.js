import './testSetup.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildApp } from './app.js'
import { previousMonth, monthOf, shiftMonth } from './months.js'

const app = await buildApp()
async function call(method, url, payload, expected = null) {
  const res = await app.inject({ method, url, payload })
  if (expected) assert.equal(res.statusCode, expected, res.body)
  else assert.ok(res.statusCode < 300, `${method} ${url}: ${res.body}`)
  return res.body ? res.json() : null
}

const month = previousMonth()
const LEWIS = 'DE89370400440532013000'
const SHARED = 'DE02120300000000202051'
const HEADER = '"Booking Date","Value Date","Partner Name","Partner Iban",Type,"Payment Reference","Account Name","Amount (EUR)","Original Amount","Original Currency","Exchange Rate"'
const n26 = (rows, m = month) =>
  [HEADER, ...rows.map(([day, partner, iban, amount, space = 'Main Account']) =>
    `${m}-${day},${m}-${day},"${partner}",${iban},"x",,"${space}",${amount},,,`)].join('\n')

const byName = async (name) => (await call('GET', '/api/categories')).find((c) => c.name === name)
let lewis, shared, members

test('the Months page is empty until a statement is saved', async () => {
  assert.deepEqual(await call('GET', '/api/months'), [])
})

test('household: add, rename, and refuse to remove an owner', async () => {
  members = await call('PUT', '/api/members', { members: [{ name: 'Lewis' }, { name: 'Ida' }] })
  assert.deepEqual(members.map((m) => m.name), ['Lewis', 'Ida'])
  await call('PUT', '/api/members', { members: [] }, 400)
  await call('PUT', '/api/members', { members: [{ name: 'A' }, { name: 'a' }] }, 400)

  lewis = await call('POST', '/api/accounts', { bankType: 'n26', customName: 'Lewis Personal', iban: 'de89 3704 0044 0532 0130 00', memberId: members[0].id })
  assert.equal(lewis.iban, LEWIS)
  assert.equal(lewis.currency, 'EUR')
  assert.equal(lewis.owner_name, 'Lewis')
  shared = await call('POST', '/api/accounts', { bankType: 'n26', customName: 'Shared', iban: SHARED })
  assert.equal(shared.owner_name, null)

  await call('PUT', '/api/members', { members: [members[1]] }, 409)
  assert.equal((await call('GET', '/api/members')).length, 2, 'nothing changes when a save is refused')
})

test('accounts: typos and duplicates are caught, edits only change what is sent', async () => {
  await call('POST', '/api/accounts', { bankType: 'n26', customName: 'X', iban: 'DE89370400440532013001' }, 400)
  await call('POST', '/api/accounts', { bankType: 'n26', customName: 'X', iban: LEWIS }, 400)
  await call('POST', '/api/accounts', { bankType: 'db', customName: 'Old bank' }, 400)
  const renamed = await call('PATCH', `/api/accounts/${lewis.id}`, { customName: 'N26 Lewis' })
  assert.equal(renamed.iban, LEWIS)
  const spare = await call('POST', '/api/accounts', { bankType: 'apobank', customName: 'Spare' })
  await call('DELETE', `/api/accounts/${spare.id}`)
})

test('both sides of a transfer become Transfer, and salaries and refunds count correctly', async () => {
  const salary = await byName('Salary · Lewis')
  const groceries = await byName('Groceries')
  await call('POST', '/api/rules', { substring: 'ACME', displayName: 'Acme', categoryId: salary.id, direction: 'in' })
  await call('POST', '/api/rules', { substring: 'REWE', displayName: 'Rewe', categoryId: groceries.id })

  const preview = await call('POST', '/api/statements/preview', {
    accountId: lewis.id,
    month,
    csvContent: n26([
      ['01', 'ACME GmbH', '', '3000.00'],
      ['02', 'Household', SHARED, '-450.00'],
      ['03', 'REWE Markt', '', '-60.00'],
      ['04', 'REWE Markt', '', '10.00'],
      ['05', 'Rainy day', '', '-200.00'],
      ['05', 'Main Account', '', '200.00', 'Rainy day'],
      ['06', 'Unknown shop', '', '-5.50']
    ])
  })
  assert.deepEqual(preview.transactions.map((t) => t.categoryName), [
    'Salary · Lewis', 'Transfer', 'Groceries', 'Groceries', 'Transfer', 'Transfer', null
  ])
  assert.equal(preview.transactions[1].ownAccountName, 'Shared')
  await call('POST', '/api/statements', preview, 201)

  const other = await call('POST', '/api/statements/preview', {
    accountId: shared.id, month, csvContent: n26([['02', 'Lewis', LEWIS, '450.00'], ['09', 'REWE Markt', '', '-100.00']])
  })
  assert.equal(other.transactions[0].categoryName, 'Transfer')
  await call('POST', '/api/statements', other, 201)

  const [row] = await call('GET', '/api/months')
  assert.deepEqual([row.month, row.uploaded, row.total], [month, 2, 2])
  const card = row.accounts[0]
  // 3000 - 450 - 60 + 10 - 200 + 200 - 5.50: income - outgoings, transfers included
  assert.equal(card.net.toFixed(2), '2494.50')
  assert.equal(card.uncategorizedCount, 1)
  assert.equal(row.accounts[1].net, 350)

  const detail = await call('GET', `/api/statements/${card.statementId}`)
  assert.equal(detail.statement.total, 55.5, 'spending: 60 - 10 refund + 5.50, no transfers')
  assert.equal(detail.statement.totalIn, 3000)
  assert.equal(detail.statement.net.toFixed(2), '2494.50')
  assert.ok(detail.transactions.find((t) => t.amount === 10).isRefund)

  // Changing a category keeps the refund flag in step
  const refund = detail.transactions.find((t) => t.amount === 10)
  const other_ = await byName('Other income')
  assert.equal((await call('PATCH', `/api/transactions/${refund.id}`, { categoryId: other_.id })).is_refund, 0)
  const marked = await call('PATCH', `/api/transactions/${refund.id}`, { isRefund: true })
  assert.deepEqual([marked.is_refund, marked.category_id], [1, null])
})

test('statement view: file name, where categories came from, and saving a batch', async () => {
  const at = shiftMonth(month, -5)
  const preview = await call('POST', '/api/statements/preview', {
    accountId: lewis.id, month: at,
    csvContent: n26([['01', 'REWE Markt', '', '-10.00'], ['02', 'Household', SHARED, '-50.00'], ['03', 'Shop', '', '-7.00'], ['04', 'Friend', '', '20.00']], at)
  })
  const { statement } = await call('POST', '/api/statements', { ...preview, fileName: 'nov.csv' }, 201)
  const url = `/api/statements/${statement.id}`
  const before = await call('GET', url)
  assert.equal(before.statement.fileName, 'nov.csv')
  assert.deepEqual(before.transactions.map((t) => t.matchedBy), ['rule', 'own-account', null, null])
  assert.equal(before.transactions[1].ownAccountName, 'Shared')

  const [rewe, , shop, friend] = before.transactions
  const eatingOut = await byName('Eating Out')
  // One bad change: nothing is saved
  await call('PATCH', `${url}/categories`, { changes: [{ id: shop.id, categoryId: eatingOut.id }, { id: 99999, categoryId: eatingOut.id }] }, 400)
  assert.equal((await call('GET', url)).transactions[2].categoryId, null)

  const after = await call('PATCH', `${url}/categories`, {
    changes: [rewe, shop, friend].map((t) => ({ id: t.id, categoryId: eatingOut.id }))
  })
  assert.deepEqual(after.transactions.map((t) => [t.categoryName, t.matchedBy]), [
    ['Eating Out', null], ['Transfer', 'own-account'], ['Eating Out', null], ['Eating Out', null]
  ])
  assert.equal(after.transactions[3].isRefund, true, 'money in under a spending category is a refund')
  assert.equal(after.statement.total, -3)
  await call('DELETE', url)
})

test('month view: every account, without transfers, investments not counted', async () => {
  const [home] = await call('GET', '/api/months')
  const detail = await call('GET', `/api/months/${month}`)
  assert.deepEqual([detail.uploaded, detail.expected], [home.uploaded, home.total])
  // Lewis: 3000 salary, -60 groceries, +10 back (its category was cleared above, still a
  // refund), -5.50. Shared: -100. The 450 to Shared and the 200 into a Space don't count.
  assert.deepEqual([detail.income, detail.outgoing, detail.net], [3000, 155.5, 2844.5])
  assert.ok(detail.transactions.every((t) => t.categoryKind !== 'transfer'))
  assert.deepEqual([...new Set(detail.transactions.map((t) => t.accountName))].sort(), ['N26 Lewis', 'Shared'])
  const dates = detail.transactions.map((t) => t.date)
  assert.deepEqual(dates, [...dates].sort())

  // Saving works across accounts in one go
  const open = detail.transactions.filter((t) => t.categoryId === null)
  const shop = open.find((t) => t.amount === 5.5)
  const edeka = detail.transactions.find((t) => t.accountName === 'Shared')
  const invested = await byName('Invested')
  const travel = await byName('Travel')
  const after = await call('PATCH', `/api/months/${month}/categories`, {
    changes: [{ id: shop.id, categoryId: invested.id }, { id: edeka.id, categoryId: travel.id }]
  })
  assert.equal(after.outgoing, 150, 'invested money is not spending')
  assert.equal(after.transactions.find((t) => t.id === edeka.id).categoryName, 'Travel')

  await call('GET', '/api/months/1999-01', undefined, 404)
  await call('PATCH', `/api/months/${month}/categories`, { changes: [{ id: 99999, categoryId: travel.id }] }, 400)
})

test('uploading the wrong or an unfinished month is refused', async () => {
  const wrong = await call('POST', '/api/statements/preview', { accountId: lewis.id, month, csvContent: n26([['01', 'A', '', '-1.00']], '2020-01') }, 400)
  assert.match(wrong.error, /no transactions in .* The file is for January 2020/)
  const current = monthOf(new Date())
  const early = await call('POST', '/api/statements/preview', { accountId: lewis.id, month: current, csvContent: n26([['01', 'A', '', '-1.00']], current) }, 400)
  assert.match(early.error, /hasn’t finished yet/)
})

test('any earlier month can be uploaded, and then shows on Home', async () => {
  const earlier = shiftMonth(month, -3)
  const choices = await call('GET', '/api/upload-months')
  assert.equal(choices.length, 24)
  assert.equal(choices[0].month, month, 'the current month is not offered')
  assert.deepEqual([choices[3].month, choices[3].uploaded, choices[3].total], [earlier, 0, 2])

  assert.deepEqual((await call('GET', '/api/months')).map((m) => m.month), [month], 'months without a statement are left out')
  const preview = await call('POST', '/api/statements/preview', { accountId: lewis.id, month: earlier, csvContent: n26([['01', 'A', '', '-1.00']], earlier) })
  await call('POST', '/api/statements', preview, 201)
  const months = await call('GET', '/api/months')
  assert.deepEqual(months.map((m) => m.month), [month, earlier])
  assert.deepEqual([months[1].uploaded, months[1].total], [1, 2], 'accounts still without a statement are listed')
})

test('shiftMonth crosses years', () => {
  assert.equal(shiftMonth('2026-01', -1), '2025-12')
  assert.equal(shiftMonth('2026-11', -23), '2024-12')
})

test('re-uploading asks first, and accounts with statements can’t be deleted', async () => {
  const body = { accountId: lewis.id, month, transactions: [] }
  assert.equal((await call('POST', '/api/statements', body, 409)).requiresConfirmation, true)
  await call('DELETE', `/api/accounts/${lewis.id}`, undefined, 409)
})

test('starting savings can be set and corrected; setup can be completed', async () => {
  assert.equal((await call('GET', '/api/savings/start')).start, null)
  assert.deepEqual((await call('POST', '/api/savings/start', { amount: 20000 })).start, { month, amount: 20000 })
  assert.equal((await call('POST', '/api/savings/start', { amount: 21000.505 })).start.amount, 21000.51)
  await call('POST', '/api/savings/start', { amount: 'lots' }, 400)
  assert.equal((await call('GET', '/api/setup')).completed, false)
  await call('POST', '/api/setup/complete')
  assert.equal((await call('GET', '/api/setup')).completed, true)
})
