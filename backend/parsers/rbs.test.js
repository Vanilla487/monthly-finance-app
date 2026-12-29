import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'fs'
import { parse } from './rbs.js'
import { isValidParsedTransaction } from './types.js'

// Made-up data in the format of a real export
const sample = fs.readFileSync(new URL('./sample-rbs.csv', import.meta.url), 'utf-8')
const [header, ...lines] = sample.trim().split('\n')

test('reads every row, oldest first, with dates, signs and balances', () => {
  const rows = parse(sample)
  assert.equal(rows.length, 8)
  assert.ok(rows.every(isValidParsedTransaction))
  assert.deepEqual(rows[0], {
    date: '2026-11-02',
    rawDescription: '1234 30OCT26 , EXAMPLE AIR , D0000000TEST , WWW.EXAMPLE.TES GB',
    displayName: 'EXAMPLE AIR',
    amount: 86.4,
    isOutflow: true,
    balance: 1113.6,
    accountNumber: '12345678'
  })
  const gift = rows.find((r) => !r.isOutflow)
  assert.deepEqual([gift.amount, gift.displayName], [1250, 'A PARENT'])
  assert.equal(rows.at(-1).balance, 2196.71)
})

test('names lose the card number and date, and can be used as rule text', () => {
  const rows = parse(sample)
  assert.deepEqual(rows.map((r) => r.displayName), [
    'EXAMPLE AIR', 'STUDENT LOAN', 'A PARENT', 'CINEMA', 'CITY BUSES', 'THE CORNER CAFE', 'THE CORNER CAFE', 'BOOKSHOP PRINCES'
  ])
  assert.ok(rows.every((r) => r.rawDescription.includes(r.displayName)))
})

test('a file with the oldest row first gives the same result', () => {
  assert.deepEqual(parse([header, ...[...lines].reverse()].join('\r\n')), parse(sample))
})

test('files that can’t be trusted are refused', () => {
  const refuses = (content, message) => assert.throws(() => parse(content), message)
  refuses([header, ...lines.toSpliced(3, 1)].join('\n'), /don’t add up/) // a missing row
  refuses(sample.replace(',1250.00,', ',-1250.00,'), /don’t add up/)
  refuses(sample.replace('02 Nov 2026', '2026-11-02'), /Couldn’t read the date/)
  refuses(sample.replace(',-86.40,', ',n/a,'), /Couldn’t read the value/)
  refuses(sample.replace('000000-12345678', '000000-87654321'), /more than one account/)
  refuses('Date,Amount\n01 Nov 2026,1', /missing columns: Type/)
  refuses(header, /empty/)
})
