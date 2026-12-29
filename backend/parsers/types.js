/**
 * A bank parser is a function with this shape:
 *
 *   parse(fileContent: string) => Array<{
 *     date: string,            // ISO format, e.g. "2026-06-01"
 *     rawDescription: string,  // untouched, exactly as it appeared in the CSV
 *     amount: number,          // always positive (unsigned)
 *     isOutflow: boolean,      // true = money leaving the account (expense)
 *     displayName?: string,    // optional: a readable part of rawDescription, for banks that
 *                               // wrap the name in card numbers and dates. Must appear in it
 *                               // word for word, because it's suggested as rule text
 *     balance?: number,        // optional: the account's balance after this row. Rows must
 *                               // then be oldest first
 *     accountNumber?: string,  // optional: the account this file belongs to; has to be the end
 *                               // of its IBAN
 *     isInternalTransfer?: boolean, // optional: money moved between the user's own
 *                               // pots in the same file (e.g. N26 Spaces)
 *     counterpartyIban?: string | null, // optional: the other side's IBAN, no spaces, upper case
 *     spaceName?: string | null // optional: the pot this row belongs to (N26 "Account Name")
 *   }>
 *
 * Parsers are responsible for their own delimiter/decimal/encoding handling,
 * and should return EVERY row (both outflows and inflows) with `isOutflow`
 * set correctly. What to do with a row is decided one level up, not inside
 * the parser itself. This keeps parsers simple and testable: "did you read
 * this row correctly" is a separate question from "should this row be kept."
 */

export function isValidParsedTransaction(txn) {
  return (
    typeof txn.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(txn.date) &&
    typeof txn.rawDescription === 'string' &&
    txn.rawDescription.length > 0 &&
    typeof txn.amount === 'number' &&
    txn.amount >= 0 &&
    typeof txn.isOutflow === 'boolean'
  )
}