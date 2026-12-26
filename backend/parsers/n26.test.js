import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'fs'
import { parse } from './n26.js'
import { isValidParsedTransaction } from './types.js'

const sample = () => parse(readFileSync(new URL('./sample-n26.csv', import.meta.url), 'utf-8'))

test('the sample file parses, with IBANs and Space names', () => {
  const rows = sample()
  assert.ok(rows.length > 0)
  assert.ok(rows.every(isValidParsedTransaction))
  assert.ok(rows.every((r) => r.spaceName))
  assert.ok(rows.some((r) => r.counterpartyIban))
  assert.ok(rows.every((r) => r.counterpartyIban === null || /^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(r.counterpartyIban)))
})

test('another file format is refused with a clear message', () => {
  assert.throws(() => parse('some,random,columns\n1,2,3'), /doesn't match expected N26 format/)
})
