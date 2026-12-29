// Import this first in any test that touches the database: it swaps the real
// database for an empty in-memory one, so tests can never change your data.
process.env.MONTHLY_DB = ':memory:'

// And no test goes online: exchange rates can't be fetched unless a test provides them.
globalThis.fetch = async () => {
  throw new Error('offline (test)')
}
