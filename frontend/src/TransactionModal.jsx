import { useState } from 'react'
import Modal from './Modal'
import { formatMoney } from './format'
import { isNeutralKind } from './categoryGroups'

// "2026-06-01" -> "Monday, 1 June 2026"
function formatLongDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(Date.UTC(y, m - 1, d)))
}

function TransactionModal({ transaction, currency, rule, accountName, onClose, onDeleted }) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState(null)

  const isIncoming = transaction.direction === 'in'
  const isTransfer = isNeutralKind(transaction.categoryKind)

  async function handleDelete() {
    setDeleting(true)
    setError(null)
    try {
      const response = await fetch(`http://localhost:3000/api/transactions/${transaction.id}`, {
        method: 'DELETE'
      })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to delete transaction')
      }
      onDeleted(transaction.id)
    } catch (err) {
      setError(err.message)
      setDeleting(false)
    }
  }

  let ruleText = 'Manually categorized'
  if (transaction.isManual) {
    ruleText = 'Added by hand — kept if the statement is re-uploaded'
  } else if (transaction.matchedBy === 'own-account') {
    ruleText = 'Between your own accounts'
  } else if (transaction.ruleId) {
    ruleText = 'Matched by a rule'
    if (rule?.substring) ruleText = `Rule: description contains “${rule.substring}”`
    else if (rule?.counterparty_iban) ruleText = `Rule: other account is …${rule.counterparty_iban.slice(-4)}`
  } else if (!transaction.categoryId) {
    ruleText = 'Not categorized yet'
  }

  return (
    <Modal onClose={onClose} size="small">
      <div className="txn-modal">
        <div className="txn-modal-header">
          <div>
            <h3 className="txn-modal-name">{transaction.displayName}</h3>
            <p className="txn-modal-date">{formatLongDate(transaction.date)}</p>
          </div>
          <button className="icon-button" aria-label="Close" onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          </button>
        </div>

        <p className={`txn-modal-amount ${isIncoming ? 'amount-in' : ''}`}>
          {formatMoney(isIncoming ? transaction.amount : -transaction.amount, currency)}
        </p>

        {isIncoming && !isTransfer && (
          <p className="txn-modal-note">
            {transaction.isRefund
              ? 'Counted as a refund: it comes off this month’s spending, under its category.'
              : 'Counted as income. If it’s money back for something you bought, pick what it was for under “Refund for” in its category list.'}
          </p>
        )}

        <dl className="txn-modal-details">
          <dt>Category</dt>
          <dd>
            <span className="dot" style={{ background: `var(--cat-${transaction.categoryColor || 'grey'})` }} />
            {transaction.categoryName || 'Uncategorized'}
          </dd>

          <dt>How</dt>
          <dd>{ruleText}</dd>

          {accountName && (
            <>
              <dt>Account</dt>
              <dd>{accountName}</dd>
            </>
          )}

          {transaction.spaceName && (
            <>
              <dt>Space</dt>
              <dd>{transaction.spaceName}</dd>
            </>
          )}

          <dt>Bank description</dt>
          <dd className="txn-modal-raw">{transaction.rawDescription}</dd>
        </dl>

        {error && <p className="form-error">{error}</p>}

        <div className="txn-modal-actions">
          {confirming ? (
            <>
              <span className="txn-modal-confirm-text">Delete this transaction?</span>
              <button className="btn-secondary" onClick={() => setConfirming(false)} disabled={deleting}>
                Cancel
              </button>
              <button className="btn-danger-solid" onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </>
          ) : (
            <button className="btn-danger" onClick={() => setConfirming(true)}>
              Delete transaction
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}

export default TransactionModal
