import './testSetup.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildApp } from './app.js'
import { forgetFailure, monthEnd, toDay } from './exchangeRates.js'
import { previousMonth, shiftMonth } from './months.js'

const app = await buildApp()
async function call(method, url, payload, expected = null) {
  const res = await app.inject({ method, url, payload })
  if (expected) assert.equal(res.statusCode, expected, res.body)
  else assert.ok(res.statusCode < 300, `${method} ${url}: ${res.body}`)
  return res.body ? res.json() : null
}

const offline = globalThis.fetch
const asked = []
// rates: { "YYYY-MM-DD": rate }
function goOnline(rates) {
  forgetFailure()
  globalThis.fetch = async (url) => {
    asked.push(String(url))
    const rate = rates[new URL(url).searchParams.get('date')]
    return new Response(JSON.stringify(rate ? { rate } : { status: 404 }), { status: rate ? 200 : 404 })
  }
}
function goOffline() {
  forgetFailure()
  globalThis.fetch = offline
}

const month = previousMonth()
const older = shiftMonth(month, -1)
const IBAN = 'GB93RBOS00000012345678' // made up
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const day = (d, m) => `${d} ${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`
const rbs = (m, number = '12345678') => `Date,Type,Description,Value,Balance,Account Name,Account Number
${day(20, m)},POS,"1234 19NOV26 CD , BOOKSHOP , EDINBURGH GB",-50.00,200.00,SAMPLE A,000000-${number}
${day('05', m)},BAC,"A PARENT , GIFT",150.00,250.00,SAMPLE A,000000-${number}`

let account
async function upload(m) {
  const preview = await call('POST', '/api/statements/preview', { accountId: account.id, month: m, csvContent: rbs(m) })
  return (await call('POST', '/api/statements', { ...preview, fileName: 'rbs.csv' }, 201)).statement
}

test('an RBS account is in pounds, a euro bank stays in euros', async () => {
  const banks = await call('GET', '/api/bank-types')
  assert.deepEqual(banks.map((b) => [b.bankType, b.currency]), [['n26', 'EUR'], ['apobank', 'EUR'], ['rbs', 'GBP']])
  account = await call('POST', '/api/accounts', { bankType: 'n26', customName: 'Lewis RBS', iban: IBAN })
  assert.equal(account.currency, 'EUR')
  account = await call('PATCH', `/api/accounts/${account.id}`, { bankType: 'rbs' })
  assert.equal(account.currency, 'GBP')
  assert.equal((await call('PATCH', `/api/accounts/${account.id}`, { customName: 'RBS' })).currency, 'GBP')
})

test('a file from another account is refused', async () => {
  const wrong = await call('POST', '/api/statements/preview', { accountId: account.id, month, csvContent: rbs(month, '87654321') }, 400)
  assert.match(wrong.error, /account ending 4321, but RBS ends in 5678/)
})

test('without any rate an upload still works, and a typed rate fills the gap', async () => {
  goOffline()
  const statement = await upload(older)
  const before = (await call('GET', `/api/statements/${statement.id}`)).statement
  assert.deepEqual([before.currency, before.closingBalance, before.net, before.rate, before.balanceRate], ['GBP', 200, 100, null, null])
  await call('POST', '/api/savings/start', { amounts: { EUR: 1000, GBP: 200 } }, 400)

  await call('PUT', '/api/exchange-rates/GBP', { rate: 0 }, 400)
  await call('PUT', '/api/exchange-rates/EUR', { rate: 1 }, 400)
  await call('PUT', '/api/exchange-rates/GBP', { rate: 1.2, date: monthEnd(older) })
  const after = (await call('GET', `/api/statements/${statement.id}`)).statement
  assert.deepEqual(after.rate, { rate: 1.2, date: monthEnd(older), exact: true, isManual: true })
  assert.deepEqual([after.balanceRate.rate, after.balanceRate.exact], [1.2, false], 'the last saved rate stands in for today’s')
})

test('the month-end rate is kept; only the newest balance follows today’s rate', async () => {
  goOnline({ [monthEnd(month)]: 1.1, [toDay()]: 1.15 })
  const statement = await upload(month)
  const detail = await call('GET', `/api/statements/${statement.id}`)
  assert.equal(detail.statement.rate.rate, 1.1)
  assert.equal(detail.statement.balanceRate.rate, 1.15)
  assert.deepEqual(detail.transactions.map((t) => t.displayName), ['A PARENT', 'BOOKSHOP'])
  assert.match(detail.transactions[1].rawDescription, /^1234 19NOV26 CD/)

  const [newest, previous] = await call('GET', '/api/months')
  assert.deepEqual([newest, previous].map((m) => m.accounts[0].balanceInEuros.toFixed(2)), ['230.00', '240.00'])
  assert.equal(newest.accounts[0].currency, 'GBP')

  goOnline({ [monthEnd(month)]: 9, [toDay()]: 9 })
  assert.equal((await call('GET', `/api/statements/${statement.id}`)).statement.rate.rate, 1.1)
  assert.ok(asked.every((url) => /^https:\/\/api\.frankfurter\.dev\/v2\/rate\/gbp\/eur\?date=[\d-]+$/.test(url)), 'only currency and day are sent')
})

test('starting savings adds up in euros and keeps its rate when corrected', async () => {
  const { start } = await call('POST', '/api/savings/start', { amounts: { EUR: 1000, GBP: 200 } })
  assert.equal(start.amount, 1230)
  assert.deepEqual(start.parts[1], { currency: 'GBP', amount: 200, rate: 1.15 })
  await call('PUT', '/api/exchange-rates/GBP', { rate: 2 })
  assert.equal((await call('POST', '/api/savings/start', { amounts: { EUR: 1000, GBP: 300 } })).start.amount, 1345)
})
