import { useState } from 'react'
import Modal from './Modal'
import { parseAmount, currencySymbol } from './format'
import { categoryGroups } from './categoryGroups'

// Last day of a "YYYY-MM" month, as "YYYY-MM-DD"
function lastDayOf(month) {
  const [y, m] = month.split('-').map(Number)
  const day = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return `${month}-${String(day).padStart(2, '0')}`
}

function AddTransactionModal({ statementId, month, currency, categories, onClose, onAdded }) {
  const [direction, setDirection] = useState('out')
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(`${month}-01`)
  const [categoryId, setCategoryId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  // The two directions offer different categories
  function changeDirection(next) {
    setDirection(next)
    setCategoryId('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const parsedAmount = parseAmount(amount)
    if (!name.trim()) return setError('Enter a name')
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return setError('Enter an amount above zero')
    if (!date.startsWith(month)) return setError('Pick a date in this statement’s month')

    setSaving(true)
    setError(null)
    try {
      const response = await fetch('http://localhost:3000/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          statementId,
          date,
          name: name.trim(),
          amount: parsedAmount,
          direction,
          categoryId: categoryId ? Number(categoryId) : null
        })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Couldn’t add the transaction')
      onAdded(data)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal onClose={onClose} size="small">
      <form className="add-txn-form" onSubmit={handleSubmit}>
        <h3>Add transaction</h3>

        <div className="view-switch" role="radiogroup" aria-label="Money in or out">
          <button type="button" role="radio" aria-checked={direction === 'out'} className={direction === 'out' ? 'active' : ''} onClick={() => changeDirection('out')}>
            Outgoing
          </button>
          <button type="button" role="radio" aria-checked={direction === 'in'} className={direction === 'in' ? 'active' : ''} onClick={() => changeDirection('in')}>
            Incoming
          </button>
        </div>

        <label>
          Name
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={direction === 'in' ? 'Rent and bills from Lewis' : 'Bakery'} autoFocus />
        </label>

        <div className="add-txn-row">
          <label>
            Amount ({currencySymbol(currency)})
            <input type="text" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />
          </label>
          <label>
            Date
            <input type="date" value={date} min={`${month}-01`} max={lastDayOf(month)} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>

        <label>
          Category
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">Uncategorized</option>
            {categoryGroups(categories, direction).map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.items.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
              </optgroup>
            ))}
          </select>
          {direction === 'in' && <small>For a refund, or someone paying back their share, pick what it was for under “Refund for”.</small>}
        </label>

        {error && <p className="form-error">{error}</p>}

        <div className="txn-modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Adding…' : 'Add transaction'}</button>
        </div>
      </form>
    </Modal>
  )
}

export default AddTransactionModal
