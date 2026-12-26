import './testSetup.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spendingAmount, incomeAmount, accountNet, isRefundFor } from './moneyFlow.js'

const txn = (direction, category_kind, is_refund = 0) => ({ amount: 100, direction, category_kind, is_refund })
const flow = (t) => [spendingAmount(t), incomeAmount(t), accountNet(t)]

test('spending, income and account change for each kind', () => {
  assert.deepEqual(flow(txn('out', 'spending')), [100, 0, -100])
  assert.deepEqual(flow(txn('out', null)), [100, 0, -100], 'uncategorised money out is spending')
  assert.deepEqual(flow(txn('in', 'income')), [0, 100, 100])
  assert.deepEqual(flow(txn('in', null)), [0, 100, 100], 'uncategorised money in is income')
  assert.deepEqual(flow(txn('in', 'spending', 1)), [-100, 0, 100], 'a refund reduces spending')
  for (const kind of ['transfer', 'invested']) {
    assert.deepEqual(flow(txn('out', kind)), [0, 0, -100])
    assert.deepEqual(flow(txn('in', kind)), [0, 0, 100])
  }
})

test('money in under a spending category is a refund', () => {
  assert.equal(isRefundFor('in', 'spending'), true)
  assert.equal(isRefundFor('in', 'income'), false)
  assert.equal(isRefundFor('out', 'spending'), false)
})
