import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filterToMonth } from './monthFilter.js'

test('keeps only the rows in the month', () => {
  const rows = ['2026-05-31', '2026-06-01', '2026-06-30', '2026-07-01'].map((date) => ({ date }))
  assert.deepEqual(filterToMonth(rows, '2026-06').map((r) => r.date), ['2026-06-01', '2026-06-30'])
})
