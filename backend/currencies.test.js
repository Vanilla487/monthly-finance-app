import './testSetup.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildApp } from './app.js'
import { monthEnd } from './exchangeRates.js'
import { previousMonth, shiftMonth } from './months.js'

const app = await buildApp()
async function call(method, url, payload, expected = null) {
  const res = await app.inject({ method, url, payload })
  if (expected) assert.equal(res.statusCode, expected, res.body)
  else assert.ok(res.statusCode < 300, `${method} ${url}: ${res.body}`)
  return res.body ? res.json() : null
}

const asked = []
function goOnline(rate) {
  globalThis.fetch = async (url) => {
    asked.push(String(url))
    return new Response(JSON.stringify({ rate }))
  }
}

const month = previousMonth()
const older = shiftMonth(month, -1)
const IBAN = 'GB93RBOS00000012345678' // made up
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const day = (d, m) => `${d} ${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`
const rbs = (m, number = '12345678') => `Date,Type,Description,Value,Balance,Account Name,Account Number
${day(20, m)},POS,"1234 19NOV26 CD , BOOKSHOP , EDINBURGH GB",-39.99,210.01,SAMPLE A,000000-${number}
${day('05', m)},BAC,"A PARENT , GIFT",150.00,250.00,SAMPLE A,000000-${number}`

let account
const preview = (m, extra = {}, expected = null) =>
  call('POST', '/api/statements/preview', { accountId: account.id, month: m, csvContent: rbs(m), ...extra }, expected)

test('changing an account’s bank changes the currency of its files', async () => {
  account = await call('POST', '/api/accounts', { bankType: 'n26', customName: 'RBS', iban: IBAN })
  assert.equal(account.currency, 'EUR')
  account = await call('PATCH', `/api/accounts/${account.id}`, { bankType: 'rbs' })
  assert.equal(account.currency, 'GBP')
})

test('a file from another account is refused', async () => {
  const wrong = await preview(month, { csvContent: rbs(month, '87654321') }, 400)
  assert.match(wrong.error, /account ending 4321, but RBS ends in 5678/)
})

test('without a rate the file isn’t read as euros: the user is asked for one', async () => {
  const reply = await preview(older, {}, 422)
  assert.deepEqual(reply.needsRate, { currency: 'GBP', date: monthEnd(older) })
  await preview(older, { exchangeRate: 0 }, 400)
  const typed = await preview(older, { exchangeRate: 1.2 })
  assert.deepEqual(typed.transactions.map((t) => t.amount), [180, 47.99])
  await preview(older, {}, 422) // a typed rate isn't kept, so a typo can be put right
})

test('pounds become euros on upload, and stay the same when uploaded again', async () => {
  goOnline(1.1971)
  const first = await preview(month)
  assert.deepEqual(first.converted, { currency: 'GBP', rate: 1.1971, date: monthEnd(month) })
  assert.deepEqual(first.transactions.map((t) => [t.displayName, t.amount]), [['A PARENT', 179.57], ['BOOKSHOP', 47.87]])
  const { statement } = await call('POST', '/api/statements', first, 201)

  const detail = await call('GET', `/api/statements/${statement.id}`)
  assert.equal(detail.statement.net.toFixed(2), '131.70')
  assert.match(detail.transactions[1].rawDescription, /^1234 19NOV26 CD/)
  assert.equal((await call('GET', '/api/months'))[0].accounts[0].net.toFixed(2), '131.70')

  goOnline(9)
  assert.deepEqual((await preview(month)).transactions, first.transactions)
  assert.deepEqual(asked, [`https://api.frankfurter.dev/v2/rate/gbp/eur?date=${monthEnd(month)}`], 'only currency and day are sent')
})
