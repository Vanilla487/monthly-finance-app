import db from './db.js'
import { httpError } from './httpError.js'

const MEMBER_COLORS = ['blue', 'purple', 'teal', 'orange', 'pink', 'green']
const salaryName = (name) => `Salary · ${name}`

export function getAllMembers() {
  return db.prepare('SELECT * FROM members ORDER BY id ASC').all()
}

export function getMemberById(id) {
  return db.prepare('SELECT * FROM members WHERE id = ?').get(id)
}

// Saves the household as one list: rows with an id are renamed, rows without one
// are added, and members missing from the list are removed. Each member has a
// "Salary · <name>" income category that follows them.
export function saveMembers(list) {
  const members = (Array.isArray(list) ? list : []).map((m) => ({
    id: m?.id ?? null,
    name: String(m?.name ?? '').trim()
  }))
  if (members.length === 0) throw httpError(400, 'Add at least one person')
  if (members.some((m) => !m.name)) throw httpError(400, 'Enter a name for each person')
  const names = members.map((m) => m.name.toLowerCase())
  if (new Set(names).size !== names.length) throw httpError(400, 'Each person needs a different name')

  db.transaction(() => {
    const keptIds = new Set(members.map((m) => m.id).filter(Boolean))
    for (const existing of getAllMembers()) {
      if (!keptIds.has(existing.id)) removeMember(existing)
    }
    for (const { id, name } of members) {
      if (id) {
        if (!getMemberById(id)) throw httpError(404, `No person found with id: ${id}`)
        db.prepare('UPDATE members SET name = ? WHERE id = ?').run(name, id)
        db.prepare('UPDATE categories SET name = ? WHERE member_id = ?').run(salaryName(name), id)
      } else {
        const count = db.prepare('SELECT COUNT(*) AS n FROM members').get().n
        const { lastInsertRowid } = db
          .prepare('INSERT INTO members (name, color) VALUES (?, ?)')
          .run(name, MEMBER_COLORS[count % MEMBER_COLORS.length])
        // Pick up a salary category left from before (e.g. kept by a reset for its rules)
        const { changes } = db
          .prepare(
            `UPDATE categories SET member_id = ? WHERE id = (
               SELECT id FROM categories
               WHERE name = ? COLLATE NOCASE AND kind = 'income' AND member_id IS NULL LIMIT 1
             )`
          )
          .run(lastInsertRowid, salaryName(name))
        if (changes === 0) {
          db.prepare("INSERT INTO categories (name, color, kind, member_id) VALUES (?, 'green', 'income', ?)")
            .run(salaryName(name), lastInsertRowid)
        }
      }
    }
  })()

  return getAllMembers()
}

function removeMember(member) {
  const accounts = db.prepare('SELECT COUNT(*) AS n FROM accounts WHERE member_id = ?').get(member.id).n
  if (accounts > 0) {
    throw httpError(409, `${member.name} still owns ${accounts} account(s). Change the owner or remove those accounts first.`)
  }
  const salary = db.prepare('SELECT id FROM categories WHERE member_id = ?').get(member.id)
  if (salary) {
    const used = db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM transactions WHERE category_id = @id) +
                (SELECT COUNT(*) FROM rules WHERE category_id = @id) AS n`
      )
      .get({ id: salary.id }).n
    // Keep a used category (and its history) as an ordinary one
    if (used > 0) db.prepare('UPDATE categories SET member_id = NULL WHERE id = ?').run(salary.id)
    else db.prepare('DELETE FROM categories WHERE id = ?').run(salary.id)
  }
  db.prepare('DELETE FROM members WHERE id = ?').run(member.id)
}
