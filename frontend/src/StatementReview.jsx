import { useState, useEffect } from 'react'
import Icon from './Icon'
import { api, showError } from './api'
import { formatShortDate } from './format'
import { StatementFileCard, ReviewSections } from './StatementParts'

function StatementReview({ upload, onBack, onSaved }) {
  const { preview, slot, fileName } = upload
  const [categories, setCategories] = useState([])
  const [rows, setRows] = useState(() => preview.transactions.map((t, i) => ({ ...t, key: i, wasMatched: !!t.matchedBy })))
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api('/categories').then(setCategories).catch(showError)
  }, [])

  async function save(confirmReplace = false) {
    setSaving(true)
    try {
      await api('/statements', {
        method: 'POST',
        body: { accountId: preview.accountId, month: preview.month, fileName, transactions: rows, confirmReplace }
      })
      onSaved()
    } catch (err) {
      if (err.status === 409 && !confirmReplace) {
        if (window.confirm(`${slot.accountName} already has a statement for this month. Replace it? Transactions you added by hand are kept.`)) {
          return save(true)
        }
      } else {
        showError(err)
      }
      setSaving(false)
    }
  }

  return (
    <div className="review-page">
      <button className="back-button" onClick={onBack}><Icon name="chevron-left" size={16} />Upload</button>
      <section className="card review-intro">
        <h2>Statement review</h2>
        <p>Check how Monthly categorised the transactions from this statement.</p>
        {preview.converted && (
          <p className="caption">
            Converted to euros: 1 {preview.converted.currency} = €{preview.converted.rate.toFixed(4)} ({formatShortDate(preview.converted.date)})
          </p>
        )}
      </section>
      <StatementFileCard bankType={slot.bankType} accountName={slot.accountName} ownerName={slot.ownerName} fileName={fileName} count={rows.length} />
      <ReviewSections rows={rows} setRows={setRows} categories={categories} />

      <footer className="page-footer">
        <button className="btn-ghost" onClick={onBack} disabled={saving}>Cancel</button>
        <button className="btn-primary" onClick={() => save()} disabled={saving}>{saving ? 'Saving…' : 'Save statement'}</button>
      </footer>
    </div>
  )
}

export default StatementReview
