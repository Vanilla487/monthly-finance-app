import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import db, { dbPath } from './db.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const migrationsDir = path.join(__dirname, 'migrations')

db.exec(`
  CREATE TABLE IF NOT EXISTS _migrations (
    id TEXT PRIMARY KEY,
    applied_at TEXT DEFAULT CURRENT_TIMESTAMP
  )
`)

const applied = new Set(
  db.prepare('SELECT id FROM _migrations').all().map((row) => row.id)
)

const pending = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith('.sql') && !applied.has(f))
  .sort()

// Existing data gets a full copy next to it before anything is changed.
if (pending.length > 0 && applied.size > 0 && dbPath !== ':memory:') {
  const backupPath = path.join(
    path.dirname(dbPath),
    `backup-before-${pending[0].replace('.sql', '')}.sqlite`
  )
  if (!fs.existsSync(backupPath)) {
    db.prepare('VACUUM INTO ?').run(backupPath)
    console.log(`Database backed up to ${backupPath}`)
  }
}

for (const file of pending) {
  console.log(`Applying migration: ${file}`)
  const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8')
  // All or nothing, so a failed migration can't leave the database half-changed
  db.transaction(() => {
    db.exec(sql)
    db.prepare('INSERT INTO _migrations (id) VALUES (?)').run(file)
  })()
}

console.log('Migrations up to date.')
