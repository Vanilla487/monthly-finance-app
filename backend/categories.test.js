import './testSetup.js'
import './migrate.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCategory, updateCategory, deleteCategory, getCategoryById, getAllCategories, getBuiltinCategory } from './categories.js'
import { createRule } from './rules.js'
import { saveMembers } from './members.js'

test('a new database has the agreed categories, by kind', () => {
  const byKind = {}
  for (const c of getAllCategories()) (byKind[c.kind] ??= []).push(c.name)
  assert.deepEqual(byKind, {
    spending: ['Discretionary', 'Eating Out', 'Going Out', 'Groceries', 'Housing & Bills', 'Subscriptions', 'Transport', 'Travel'],
    invested: ['Invested'],
    income: ['Other income'],
    transfer: ['Transfer']
  })
})

test('colours must come from the preset palette', () => {
  assert.throws(() => createCategory({ name: 'Bad', color: '#ff00ff' }), /Invalid color/)
  const cat = createCategory({ name: 'Pets', color: 'teal' })
  assert.equal(cat.kind, 'spending')
  assert.throws(() => updateCategory(cat.id, { name: 'Pets', color: 'nope' }), /Invalid color/)
  assert.equal(updateCategory(cat.id, { name: 'Dog', color: 'pink' }).name, 'Dog')
  deleteCategory(cat.id)
  assert.equal(getCategoryById(cat.id), undefined)
})

test('built-in categories can’t be renamed, deleted or added', () => {
  for (const kind of ['transfer', 'invested']) {
    const c = getBuiltinCategory(kind)
    assert.throws(() => updateCategory(c.id, { name: 'X', color: 'red' }), /built in/)
    assert.throws(() => deleteCategory(c.id), /built in/)
    assert.throws(() => createCategory({ name: 'X', color: 'red', kind }), /kind must be/)
  }
})

test('salary categories follow the person', () => {
  const [ana] = saveMembers([{ name: 'Ana' }])
  const salary = () => getAllCategories().find((c) => c.member_id === ana.id)
  assert.equal(salary().name, 'Salary · Ana')
  assert.equal(salary().kind, 'income')
  assert.throws(() => updateCategory(salary().id, { name: 'Pay', color: 'green' }), /follow the person/)
  assert.throws(() => deleteCategory(salary().id), /belong to a person/)
  saveMembers([{ id: ana.id, name: 'Anna' }])
  assert.equal(salary().name, 'Salary · Anna')
})

test('a category used by a rule can’t be deleted', () => {
  const cat = createCategory({ name: 'Used', color: 'orange' })
  createRule({ substring: 'SHOP', displayName: 'Shop', categoryId: cat.id })
  assert.throws(() => deleteCategory(cat.id), /FOREIGN KEY/)
})
