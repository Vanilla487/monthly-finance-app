import './testSetup.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildApp } from './app.js'
import db from './db.js'

const app = await buildApp()
async function call(method, url, payload, expected = null) {
  const res = await app.inject({ method, url, payload })
  if (expected) assert.equal(res.statusCode, expected, res.body)
  else assert.ok(res.statusCode < 300, `${method} ${url}: ${res.body}`)
  return res.body ? res.json() : null
}

const categories = await call('GET', '/api/categories')
const id = (name) => categories.find((c) => c.name === name).id
const main = await call('POST', '/api/accounts', { bankType: 'n26', customName: 'Main' })
const shared = await call('POST', '/api/accounts', { bankType: 'n26', customName: 'Shared' })

async function statement(account, month, rows) {
  const transactions = rows.map(([name, amount, direction = 'out']) => ({
    date: `${month}-05`, rawDescription: 'x', amount, direction, categoryId: name && id(name)
  }))
  await call('POST', '/api/statements', { accountId: account.id, month, transactions })
}

test('no statements yet: no months, every spending category, no pins', async () => {
  const trends = await call('GET', '/api/trends')
  assert.deepEqual(trends.months, [])
  assert.deepEqual(trends.pins, [])
  assert.equal(trends.savingsStart, null)
  assert.ok(trends.categories.some((c) => c.name === 'Groceries'))
  assert.ok(!trends.categories.some((c) => ['Transfer', 'Invested', 'Other income'].includes(c.name)))
})

test('months count like the Month view, across accounts', async () => {
  await statement(main, '2025-01', [['Other income', 3000, 'in'], ['Transfer', 400], ['Invested', 500], ['Travel', 1000], [null, 20]])
  await statement(shared, '2025-01', [['Transfer', 400, 'in'], ['Groceries', 300], ['Groceries', 50, 'in']])
  const [january] = (await call('GET', '/api/trends')).months
  assert.deepEqual(january, {
    month: '2025-01', hasStatements: true, income: 3000, outgoing: 1270, net: 1730, invested: 500, savings: null,
    spending: { uncategorized: 20, [id('Groceries')]: 250, [id('Travel')]: 1000 }
  })
  const view = await call('GET', '/api/months/2025-01')
  assert.deepEqual([view.income, view.outgoing, view.net], [january.income, january.outgoing, january.net])
})

test('a month without statements stays in between, marked', async () => {
  await statement(main, '2025-03', [['Other income', 2000, 'in'], ['Groceries', 500], ['Invested', 200, 'in']])
  await statement(main, '2025-04', [['Groceries', 100], ['Invested', 300]])
  const { months } = await call('GET', '/api/trends')
  assert.deepEqual(months.map((m) => [m.month, m.hasStatements]), [
    ['2025-01', true], ['2025-02', false], ['2025-03', true], ['2025-04', true]
  ])
})

test('savings: none before the start, its own month isn’t added, then net minus invested', async () => {
  db.prepare("INSERT INTO savings_entries (month, type, amount) VALUES ('2025-02', 'start', 10000)").run()
  const { months, savingsStart } = await call('GET', '/api/trends')
  assert.equal(savingsStart.amount, 10000)
  // March: +1,500 net, and 200 back from the broker. April: −100 net, 300 invested.
  assert.deepEqual(months.map((m) => m.savings), [null, 10000, 11700, 11300])
  db.prepare("UPDATE savings_entries SET month = '2024-12'").run()
  assert.equal((await call('GET', '/api/trends')).months[0].savings, 11230, 'a start before the first statement')
})

test('pins: saved in order, at most three, spending categories only, deleted ones drop out', async () => {
  const extra = await call('POST', '/api/categories', { name: 'Pets', color: 'grey' })
  const pins = [id('Travel'), extra.id, id('Groceries')]
  assert.deepEqual((await call('PUT', '/api/trends/pins', { categoryIds: pins })).pins, pins)
  await call('PUT', '/api/trends/pins', { categoryIds: [...pins, id('Transport')] }, 400)
  await call('PUT', '/api/trends/pins', { categoryIds: [id('Transfer')] }, 400)
  await call('PUT', '/api/trends/pins', {}, 400)
  await call('DELETE', `/api/categories/${extra.id}`)
  assert.deepEqual((await call('GET', '/api/trends')).pins, [id('Travel'), id('Groceries')])
})
