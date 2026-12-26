import db from './db.js'
import { isValidColor } from './categoryColors.js'
import { httpError } from './httpError.js'

// Transfer and Invested are built in; users add spending and income categories.
const USER_KINDS = ['spending', 'income']

export function createCategory({ name, color, kind = 'spending' }) {
  if (!isValidColor(color)) throw httpError(400, `Invalid color: ${color}`)
  if (!USER_KINDS.includes(kind)) throw httpError(400, "kind must be 'spending' or 'income'")
  const result = db
    .prepare('INSERT INTO categories (name, color, kind) VALUES (?, ?, ?)')
    .run(name, color, kind)
  return getCategoryById(result.lastInsertRowid)
}

export function getCategoryById(id) {
  return db.prepare('SELECT * FROM categories WHERE id = ?').get(id)
}

export function getBuiltinCategory(kind) {
  return db.prepare('SELECT * FROM categories WHERE is_builtin = 1 AND kind = ?').get(kind)
}

export function getAllCategories() {
  return db.prepare('SELECT * FROM categories ORDER BY name ASC').all()
}

function assertEditable(category) {
  if (category?.is_builtin) {
    throw httpError(409, `${category.name} is built in and can’t be renamed or deleted`)
  }
}

export function updateCategory(id, { name, color }) {
  if (color && !isValidColor(color)) throw httpError(400, `Invalid color: ${color}`)
  const existing = getCategoryById(id)
  assertEditable(existing)
  if (existing?.member_id && name !== existing.name) {
    throw httpError(409, 'Salary categories follow the person’s name. Rename them in Household.')
  }
  db.prepare('UPDATE categories SET name = ?, color = ? WHERE id = ?').run(name, color, id)
  return getCategoryById(id)
}

export function deleteCategory(id) {
  const existing = getCategoryById(id)
  assertEditable(existing)
  if (existing?.member_id) {
    throw httpError(409, 'Salary categories belong to a person. Remove them in Household.')
  }
  db.prepare('DELETE FROM categories WHERE id = ?').run(id)
}
