import { test } from 'node:test'
import assert from 'node:assert/strict'
import { axisTicks, cardLayout, monthsIn, orderCategories, periodOptions, savingsChange, summarize } from './trendsSummary.js'

const month = (key, income, outgoing, more = {}) => ({
  month: key, hasStatements: true, income, outgoing, net: income - outgoing, invested: 0, savings: null, spending: {}, ...more
})

test('periods: a year is "so far" until its December is in', () => {
  const labels = (keys) => periodOptions(keys.map((k) => month(k, 0, 0))).map((p) => p.label)
  assert.deepEqual(labels(['2026-11', '2026-12', '2027-01']), ['Last 12 months', '2026', '2027 so far'])
  assert.deepEqual(labels(['2026-12']), ['Last 12 months', '2026'])
})

test('the last 12 months, or one year', () => {
  const months = Array.from({ length: 15 }, (_, i) => month(`${2026 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`, 0, 0))
  assert.equal(monthsIn(months, 'recent')[0].month, '2026-04')
  assert.equal(monthsIn(months, '2027').length, 3)
})

test('averages skip only months without any statement', () => {
  const s = summarize([
    month('2026-01', 1000, 400, { spending: { 1: 400 } }),
    month('2026-02', 0, 0, { hasStatements: false }),
    month('2026-03', 1000, 1200)
  ])
  assert.equal(s.averageOutgoing, 800)
  assert.equal(s.averageNet, 200)
  assert.equal(s.averageOf(1), 200)
  assert.equal(s.keptShare, 0.2)
  assert.equal(s.highest.month, '2026-03')
  assert.equal(summarize([month('2026-01', 0, 50)]).keptShare, null, 'no income, no share')
})

test('savings change: from the starting figure, or from the month before the period', () => {
  const months = [month('2026-11', 0, 0), month('2026-12', 0, 0, { savings: 20000 }), month('2027-01', 0, 0, { savings: 21000 })]
  const start = { month: '2026-12', amount: 20000 }
  assert.deepEqual(savingsChange(months, months, start), { current: 21000, change: 1000, since: null })
  assert.deepEqual(savingsChange(months, months.slice(2), start), { current: 21000, change: 1000, since: '2026-12' })
  assert.equal(savingsChange(months, months.slice(0, 1), start), null)
})

test('categories: pins in their own order, then by average, uncategorized only when there is some', () => {
  const categories = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }, { id: 4, name: 'D' }]
  const months = [month('2026-01', 0, 0, { spending: { 1: 10, 2: 50, 3: 5, uncategorized: 20 } })]
  const order = (ms) => orderCategories(categories, [3, 1], ms, summarize(ms)).map((c) => c.name)
  assert.deepEqual(order(months), ['C', 'A', 'B', 'Uncategorized', 'D'])
  assert.deepEqual(order([month('2026-01', 0, 0)]), ['C', 'A', 'B', 'D'])
})

test('cards fill their rows for any number of pins', () => {
  for (let total = 3; total <= 12; total++) {
    for (let pins = 0; pins <= 3; pins++) {
      const first = Array.from({ length: total }, (_, i) => cardLayout(i, pins, total).perRow)
      if (pins === 1) assert.deepEqual(first.slice(0, 3), [2, 4, 4])
      else assert.ok(first.slice(0, pins).every((n) => n === pins))
      assert.ok(first.every((n) => n >= 1 && n <= 5), `${total} cards, ${pins} pins: ${first}`)
    }
  }
})

test('axis ticks are round and cover the range', () => {
  assert.deepEqual(axisTicks(0, 8900), [0, 2500, 5000, 7500, 10000])
  assert.deepEqual(axisTicks(20000, 35564, 3), [20000, 30000, 40000])
  assert.deepEqual(axisTicks(-500, 1500, 2), [-1000, 0, 1000, 2000])
  assert.ok(axisTicks(0, 0).length >= 1)
  assert.ok(axisTicks(20000, 20000).every(Number.isFinite))
})
