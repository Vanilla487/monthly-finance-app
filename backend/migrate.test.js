// Upgrades a copy of the pre-household database and checks nothing the user had is lost.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'fs'
import os from 'os'
import path from 'path'
import Database from 'better-sqlite3'

test('an existing database is backed up and upgraded without losing data', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'monthly-'))
  process.env.MONTHLY_DB = path.join(dir, 'monthly.sqlite')

  const old = new Database(process.env.MONTHLY_DB)
  old.exec('CREATE TABLE _migrations (id TEXT PRIMARY KEY, applied_at TEXT DEFAULT CURRENT_TIMESTAMP)')
  const migrations = new URL('./migrations/', import.meta.url)
  for (const file of fs.readdirSync(migrations).sort().filter((f) => f < '009')) {
    old.exec(fs.readFileSync(new URL(file, migrations), 'utf-8'))
    old.prepare('INSERT INTO _migrations (id) VALUES (?)').run(file)
  }
  old.exec(`
    INSERT INTO accounts (bank_type, custom_name) VALUES ('n26', 'Mine'), ('db', 'Old joint');
    INSERT INTO statements (account_id, month) VALUES (1, '2026-06'), (2, '2026-06');
    INSERT INTO rules (substring, display_name, category_id) VALUES ('RENT', 'Rent', 2);
    INSERT INTO transactions (statement_id, date, raw_description, display_name, amount, category_id)
      VALUES (1, '2026-06-01', 'RENT', 'RENT', 700, 2), (2, '2026-06-02', 'X', 'X', 5, NULL);
  `)
  old.close()

  await import('./migrate.js')
  const { default: db } = await import('./db.js')
  const { buildMonthOverview } = await import('./monthOverview.js')

  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM transactions').get().n, 2)
  assert.equal(db.prepare('SELECT direction FROM rules').get().direction, 'out')
  const names = db.prepare('SELECT name FROM categories').all().map((c) => c.name)
  assert.ok(names.includes('Fixed Costs'), 'a category in use stays')
  assert.ok(!names.includes('Savings'), 'an unused old seed goes')
  assert.equal(names.filter((n) => n === 'Groceries').length, 1)

  const june = buildMonthOverview().find((m) => m.month === '2026-06')
  assert.equal(june.accounts.length, 2, 'statements from a removed bank still show')

  const backup = new Database(path.join(dir, 'backup-before-009_household.sqlite'), { readonly: true })
  assert.equal(backup.prepare('SELECT COUNT(*) AS n FROM categories').get().n, 5)
  backup.close()
  db.close()
  fs.rmSync(dir, { recursive: true })
})
