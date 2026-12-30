import db from './db.js'
import { getCategoryById } from './categories.js'
import { normalizeIban } from './iban.js'
import { isRefundFor } from './moneyFlow.js'
import { httpError } from './httpError.js'
import { findStatementByAccountAndMonth, createStatement, deleteStatement } from './statements.js'
import {
  createTransaction,
  deleteTransactionsByStatement,
  getTransactionById,
  getTransactionsByStatement,
  updateTransactionCategoryAndRefund
} from './transactions.js'

export function commitStatement({ accountId, month, transactions, fileName = null }) {
  const existing = findStatementByAccountAndMonth(accountId, month)

  const commit = db.transaction(() => {
    // Hand-added transactions aren't in any bank file, so a re-upload carries them over.
    const manualTransactions = existing
      ? getTransactionsByStatement(existing.id).filter((t) => t.is_manual)
      : []

    if (existing) {
      deleteTransactionsByStatement(existing.id)
      deleteStatement(existing.id)
    }

    const statement = createStatement({ accountId, month, fileName })

    for (const txn of transactions) {
      const direction = txn.direction === 'in' ? 'in' : 'out'
      const category = txn.categoryId ? getCategoryById(txn.categoryId) : null
      createTransaction({
        statementId: statement.id,
        date: txn.date,
        rawDescription: txn.rawDescription,
        displayName: txn.displayName || txn.rawDescription,
        amount: txn.amount,
        direction,
        isRefund: isRefundFor(direction, category?.kind),
        categoryId: txn.categoryId ?? null,
        ruleId: txn.ruleId ?? null,
        counterpartyIban: normalizeIban(txn.counterpartyIban),
        spaceName: txn.spaceName ?? null,
        matchedBy: txn.ruleId ? 'rule' : txn.matchedBy === 'own-account' ? 'own-account' : null
      })
    }

    for (const t of manualTransactions) {
      createTransaction({
        statementId: statement.id,
        date: t.date,
        rawDescription: t.raw_description,
        displayName: t.display_name,
        amount: t.amount,
        direction: t.direction,
        isRefund: !!t.is_refund,
        isManual: true,
        categoryId: t.category_id,
        ruleId: null
      })
    }

    return statement
  })

  const statement = commit()
  return { statement, replaced: !!existing }
}

// Saves the categories picked in the statement or month view together: all of them or
// none. changes: [{ id, categoryId, ruleId? }], all within the given statements.
export function saveCategories(statementIds, changes) {
  const ids = new Set(statementIds.flatMap((id) => getTransactionsByStatement(id)).map((t) => t.id))
  db.transaction(() => {
    for (const { id, categoryId, ruleId = null } of changes) {
      if (!ids.has(id)) throw httpError(400, `Transaction ${id} isn’t part of this view`)
      const category = categoryId ? getCategoryById(categoryId) : null
      if (categoryId && !category) throw httpError(400, `No category found with id: ${categoryId}`)
      const { direction } = getTransactionById(id)
      updateTransactionCategoryAndRefund(id, category?.id ?? null, isRefundFor(direction, category?.kind), category ? ruleId : null)
    }
  })()
}
