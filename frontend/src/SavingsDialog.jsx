import { useState } from 'react'
import Dialog from './Dialog'
import { TextField } from './Field'
import { api, showError } from './api'
import { parseAmount, formatPlainNumber, formatMoney } from './format'

function SavingsDialog({ start, onClose, onSaved }) {
  const [text, setText] = useState(start ? formatPlainNumber(start.amount) : '')
  const [saving, setSaving] = useState(false)
  const amount = parseAmount(text)
  const isValid = Number.isFinite(amount)

  async function save() {
    setSaving(true)
    try {
      await api('/savings/start', { method: 'POST', body: { amount } })
      onSaved()
    } catch (err) {
      showError(err)
      setSaving(false)
    }
  }

  return (
    <Dialog
      title="How much do you have right now?"
      description="Add up all your accounts and savings. Leave out investments."
      onClose={onClose}
      submitLabel="Save starting savings"
      onSubmit={save}
      submitDisabled={saving || !isValid}
    >
      <TextField
        label="Total today (€)"
        inputMode="decimal"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="20,000"
        helper={isValid ? `This is your starting point: ${formatMoney(amount)}` : 'This is your starting point.'}
        autoFocus
      />
    </Dialog>
  )
}

export default SavingsDialog
