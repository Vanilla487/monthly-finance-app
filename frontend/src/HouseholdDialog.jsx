import { useState } from 'react'
import Dialog from './Dialog'
import Icon from './Icon'
import { TextField } from './Field'
import { api, showError } from './api'

function HouseholdDialog({ members, onClose, onSaved }) {
  const [rows, setRows] = useState(() =>
    members.length > 0
      ? members.map((m) => ({ key: m.id, id: m.id, name: m.name }))
      : [{ key: 'new-0', name: '' }, { key: 'new-1', name: '' }]
  )
  const [nextKey, setNextKey] = useState(2)
  const [saving, setSaving] = useState(false)

  // Rows left empty are ignored, unless they're an existing person whose name was cleared
  const filled = rows.filter((r) => r.name.trim() || r.id)

  async function save() {
    setSaving(true)
    try {
      await api('/members', { method: 'PUT', body: { members: filled.map(({ id, name }) => ({ id, name })) } })
      onSaved()
    } catch (err) {
      showError(err)
      setSaving(false)
    }
  }

  return (
    <Dialog
      title="Who’s in your household?"
      description="Add everyone whose accounts you’ll upload. You can change this later in Settings."
      onClose={onClose}
      submitLabel="Save household"
      onSubmit={save}
      submitDisabled={saving || filled.length === 0}
    >
      <div className="dialog-list">
        {rows.map((row, i) => (
          <div className="dialog-list-row" key={row.key}>
            <TextField
              label="Name"
              value={row.name}
              autoFocus={row.isAdded || (i === 0 && nextKey === 2)}
              onChange={(e) => setRows(rows.map((r) => (r === row ? { ...r, name: e.target.value } : r)))}
            />
            <button
              type="button"
              className="icon-button"
              aria-label={`Remove ${row.name || 'this person'}`}
              disabled={rows.length === 1}
              onClick={() => setRows(rows.filter((r) => r !== row))}
            >
              <Icon name="trash" />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            setRows([...rows, { key: `new-${nextKey}`, name: '', isAdded: true }])
            setNextKey(nextKey + 1)
          }}
        >
          + Add person
        </button>
      </div>
    </Dialog>
  )
}

export default HouseholdDialog
