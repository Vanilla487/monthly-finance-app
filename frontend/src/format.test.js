import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseAmount, formatAxisMoney, formatMoney, formatSignedMoney, formatWholeMoney } from './format.js'

test('amounts typed in English or German style', () => {
  const cases = {
    '20,000': 20000, '20.000': 20000, '20000': 20000, '1,234,567': 1234567,
    '1,234.56': 1234.56, '1.234,56': 1234.56, '12,50': 12.5, '12.5': 12.5,
    '0,500': 0.5, '1234.5': 1234.5, '€ 45,90': 45.9, '-300': -300
  }
  for (const [text, expected] of Object.entries(cases)) assert.equal(parseAmount(text), expected, text)
  for (const text of ['', 'abc', '12a', ',']) assert.ok(Number.isNaN(parseAmount(text)), text)
})

test('money is shown with a real minus sign, and never as minus zero', () => {
  assert.equal(formatMoney(3420.23), '€3,420.23')
  assert.equal(formatMoney(-270), '−€270.00')
  assert.equal(formatMoney(-0.001), '€0.00')
})

test('whole euros: signs, and short axis labels', () => {
  assert.deepEqual([128.4, -5.2, -0.4].map(formatWholeMoney), ['€128', '−€5', '€0'])
  assert.deepEqual([2021.4, -154, 0.3].map(formatSignedMoney), ['+€2,021', '−€154', '€0'])
  assert.deepEqual([500, 2500, 20000, -1000].map(formatAxisMoney), ['€500', '€2.5k', '€20k', '−€1k'])
})
