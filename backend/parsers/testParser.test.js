import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse } from './testParser.js'
import { isValidParsedTransaction } from './types.js'

test('parses simple rows', () => {
  const rows = parse('2026-06-01,REWE,38.12,out\n2026-06-02,SALARY,2000.00,in')
  assert.ok(rows.every(isValidParsedTransaction))
  assert.equal(rows.filter((t) => t.isOutflow).length, 1)
})
