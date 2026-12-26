import './testSetup.js'
import './migrate.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRule, updateRule, findMatchingRule } from './rules.js'
import { getAllCategories } from './categories.js'

const id = (name) => getAllCategories().find((c) => c.name === name).id
const match = (rawDescription, direction = 'out', counterpartyIban = null) =>
  findMatchingRule({ rawDescription, direction, counterpartyIban })?.display_name ?? null

test('text: longest match wins, case-insensitive', () => {
  createRule({ substring: 'REWE', displayName: 'Rewe', categoryId: id('Groceries') })
  createRule({ substring: 'REWE MARKT', displayName: 'Rewe Markt', categoryId: id('Groceries') })
  assert.equal(match('Rewe Markt Berlin'), 'Rewe Markt')
  assert.equal(match('REWE FILIALE 123'), 'Rewe')
  assert.equal(match('SOMETHING ELSE'), null)
})

test('direction limits which rows a rule applies to', () => {
  createRule({ substring: 'ACME', displayName: 'Acme pay', categoryId: id('Other income'), direction: 'in' })
  assert.equal(match('ACME GMBH', 'in'), 'Acme pay')
  assert.equal(match('ACME GMBH', 'out'), null)
  assert.equal(match('REWE', 'in'), 'Rewe', 'rules apply to both directions by default')
})

test('IBAN beats text, whatever the spacing it was typed with', () => {
  createRule({ displayName: 'To shared', categoryId: id('Transfer'), counterpartyIban: 'de89 3704 0044 0532 0130 00' })
  assert.equal(match('REWE MARKT', 'out', 'DE89370400440532013000'), 'To shared')
  assert.equal(match('REWE MARKT', 'out', 'DE02120300000000202051'), 'Rewe Markt')
})

test('a rule needs something to match on', () => {
  assert.throws(() => createRule({ displayName: 'X', categoryId: id('Transfer') }), /text or an IBAN/)
  assert.throws(() => createRule({ substring: 'X', displayName: 'X', categoryId: 9999 }), /No category/)
})

test('editing text keeps the direction and IBAN', () => {
  const rule = createRule({ substring: 'A', displayName: 'A', categoryId: id('Transfer'), direction: 'in', counterpartyIban: 'DE02120300000000202051' })
  const updated = updateRule(rule.id, { substring: 'B', displayName: 'B', categoryId: id('Transfer') })
  assert.equal(updated.direction, 'in')
  assert.equal(updated.counterparty_iban, 'DE02120300000000202051')
})
