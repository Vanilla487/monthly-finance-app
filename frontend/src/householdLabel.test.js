import { test } from 'node:test'
import assert from 'node:assert/strict'
import { householdLabel, initials } from './householdLabel.js'

const household = (...names) => names.map((name) => ({ name }))

test('everyone in the household, shortened from three people', () => {
  assert.equal(householdLabel([]), '')
  assert.equal(householdLabel(household('Lewis')), 'Lewis')
  assert.equal(householdLabel(household('Lewis', 'Ida')), 'Lewis & Ida')
  assert.equal(householdLabel(household('Lewis', 'Ida', 'Max')), 'Lewis, Ida + 1')
  assert.equal(householdLabel(household('Lewis', 'Ida', 'Max', 'Eva')), 'Lewis, Ida + 2')
})

test('initials: up to two letters', () => {
  assert.equal(initials('Ida'), 'I')
  assert.equal(initials('anna maria lena'), 'AM')
})
