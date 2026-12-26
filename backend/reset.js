// npm run reset: backs up the database, then clears everything except rules.
import path from 'path'
import './migrate.js'
import db, { dbPath } from './db.js'
import { resetData } from './resetData.js'

const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
const backupPath = path.join(path.dirname(dbPath), `backup-before-reset-${stamp}.sqlite`)
db.prepare('VACUUM INTO ?').run(backupPath)

const { removed, kept } = resetData()
const list = (counts) => Object.entries(counts).map(([name, n]) => `${n} ${name}`).join(', ')
console.log(`\nRemoved: ${list(removed)}, starting savings`)
console.log(`Kept: ${list(kept)}`)
console.log(`Backup: ${backupPath}`)
