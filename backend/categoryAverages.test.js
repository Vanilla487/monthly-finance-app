import './testSetup.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildApp } from './app.js'

const app = await buildApp()
async function call(method, url, payload) {
  const res = await app.inject({ method, url, payload })
  assert.ok(res.statusCode < 300, `${method} ${url}: ${res.body}`)
  return res.json()
}

const categories = await call('GET', '/api/categories')
const id = (name) => categories.find((c) => c.name === name).id
const main = await call('POST', '/api/accounts', { bankType: 'n26', customName: 'Main' })
const shared = await call('POST', '/api/accounts', { bankType: 'n26', customName: 'Shared' })

// rows: [category name or null, amount, direction]
async function statement(account, month, rows) {
  const transactions = rows.map(([name, amount, direction = 'out']) => ({
    date: `${month}-05`, rawDescription: 'x', amount, direction, categoryId: name && id(name)
  }))
  return (await call('POST', '/api/statements', { accountId: account.id, month, transactions })).statement.id
}

test('no averages until three earlier months have statements', async () => {
  await statement(main, '2025-01', [['Groceries', 9000]])
  await statement(main, '2025-02', [['Groceries', 100], ['Travel', 300]])
  const march = await statement(main, '2025-03', [['Groceries', 200]])
  assert.equal((await call('GET', `/api/statements/${march}`)).averages, null)
  assert.equal((await call('GET', '/api/months/2025-03')).averages, null)
})

test('averages: refunds come off, a month without spending counts as zero, transfers and later months don’t count', async () => {
  await statement(main, '2025-04', [['Groceries', 60], ['Groceries', 30, 'in'], ['Transfer', 500], [null, 80]])
  await statement(main, '2025-05', [['Groceries', 70]])
  await statement(main, '2025-06', [['Groceries', 80]])
  await statement(main, '2025-07', [['Groceries', 120]])
  const august = await statement(main, '2025-08', [['Groceries', 5]])
  await statement(main, '2025-09', [['Groceries', 7000]])

  // February to July: six months, so January is out
  const { averages } = await call('GET', `/api/statements/${august}`)
  assert.deepEqual(averages, { [id('Groceries')]: 600 / 6, [id('Travel')]: 300 / 6 })
})

test('the month view averages every account; a statement only its own', async () => {
  await statement(shared, '2025-07', [['Groceries', 60]])
  const own = await statement(shared, '2025-08', [['Groceries', 10]])
  assert.equal((await call('GET', '/api/months/2025-08')).averages[id('Groceries')], 660 / 6)
  assert.equal((await call('GET', `/api/statements/${own}`)).averages, null)
})
