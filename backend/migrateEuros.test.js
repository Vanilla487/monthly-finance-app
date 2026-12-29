// Amounts that migration 014 let in as pounds become euros; euro accounts are untouched.
import './testSetup.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'fs'
import Database from 'better-sqlite3'

test('statements stored in pounds are converted once', () => {
  const db = new Database(':memory:')
  const dir = new URL('./migrations/', import.meta.url)
  const run = (file) => db.exec(fs.readFileSync(new URL(file, dir), 'utf-8'))
  const files = fs.readdirSync(dir).sort()
  files.filter((f) => f < '015').forEach(run)
  db.exec(`
    INSERT INTO accounts (id, bank_type, custom_name, currency) VALUES (1, 'n26', 'N26', 'EUR'), (2, 'rbs', 'RBS', 'GBP'), (3, 'x', 'No rate', 'USD');
    INSERT INTO statements (id, account_id, month, closing_balance) VALUES (1, 1, '2026-11', NULL), (2, 2, '2026-11', 100), (3, 3, '2026-11', 100);
    INSERT INTO transactions (statement_id, date, raw_description, display_name, amount)
      VALUES (1, '2026-11-01', 'A', 'A', 10), (2, '2026-11-01', 'B', 'B', 39.99), (3, '2026-11-01', 'C', 'C', 5);
    INSERT INTO exchange_rates VALUES ('GBP', '2026-12-29', 2, 'api'), ('GBP', '2026-11-30', 1.2, 'manual');
    INSERT INTO savings_entries (month, type, amount, parts) VALUES ('2026-11', 'start', 1230, '[]');
  `)
  run('015_euros_only.sql')
  assert.deepEqual(db.prepare('SELECT raw_description, amount FROM transactions').raw().all(), [['A', 10], ['B', 47.99]])
  assert.deepEqual(db.prepare('SELECT id FROM statements').pluck().all(), [1, 2], 'no rate: has to be uploaded again')
  assert.equal(db.prepare('SELECT amount FROM savings_entries').get().amount, 1230)
  assert.deepEqual(db.prepare('SELECT as_of FROM exchange_rates').pluck().all(), ['2026-12-29'])
})
