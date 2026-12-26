// Import this first in any test that touches the database: it swaps the real
// database for an empty in-memory one, so tests can never change your data.
process.env.MONTHLY_DB = ':memory:'
