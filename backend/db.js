import Database from 'better-sqlite3'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// MONTHLY_DB lets the tests run on a throwaway database instead of the real one.
export const dbPath = process.env.MONTHLY_DB || path.join(__dirname, 'data', 'monthly.sqlite')

const db = new Database(dbPath)
db.pragma('foreign_keys = ON')
db.pragma('journal_mode = WAL')

export default db
