import { useState, useEffect } from 'react'
import Dialog from './Dialog'
import Icon from './Icon'
import BankLogo from './BankLogo'
import { TextField, SelectField } from './Field'
import { api, showError } from './api'

const DESCRIPTION = 'Add each account you’ll upload statements from. You can add more later.'

function AccountForm({ account, members, bankTypes, onBack, onClose, onSaved }) {
  const [form, setForm] = useState({
    bankType: account?.bank_type ?? bankTypes[0]?.bankType ?? '',
    customName: account?.custom_name ?? '',
    memberId: account ? String(account.member_id ?? '') : String(members[0]?.id ?? ''),
    iban: account?.iban?.replace(/(.{4})(?=.)/g, '$1 ') ?? ''
  })
  const [saving, setSaving] = useState(false)
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const isBritish = bankTypes.find((b) => b.bankType === form.bankType)?.currency === 'GBP'

  async function save() {
    setSaving(true)
    try {
      await api(account ? `/accounts/${account.id}` : '/accounts', {
        method: account ? 'PATCH' : 'POST',
        body: { ...form, memberId: form.memberId ? Number(form.memberId) : null }
      })
      onSaved()
    } catch (err) {
      showError(err)
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={account ? 'Edit account' : 'Add an account'}
      description={account ? undefined : DESCRIPTION}
      onClose={onClose}
      onCancel={onBack}
      submitLabel={account ? 'Save account' : 'Add account'}
      onSubmit={save}
      submitDisabled={saving || !form.customName.trim()}
    >
      <div className="dialog-fields">
        <SelectField label="Bank" value={form.bankType} onChange={set('bankType')}>
          {bankTypes.map((b) => <option key={b.bankType} value={b.bankType}>{b.label}</option>)}
        </SelectField>
        <TextField label="Account name" value={form.customName} onChange={set('customName')} placeholder="Lewis Personal" autoFocus />
        <SelectField label="Owner" value={form.memberId} onChange={set('memberId')}>
          {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          <option value="">Shared</option>
        </SelectField>
        <TextField
          label="IBAN"
          value={form.iban}
          onChange={set('iban')}
          placeholder={isBritish ? 'GB00 RBOS 0000 0000 0000 00' : 'DE00 0000 0000 0000 0000 00'}
          helper={isBritish
            ? 'Lets Monthly check that a file is from this account, and recognise transfers between your accounts.'
            : 'Lets Monthly recognise transfers between your accounts.'}
        />
      </div>
    </Dialog>
  )
}

function AccountsDialog({ members, onClose, onChanged }) {
  const [accounts, setAccounts] = useState(null)
  const [bankTypes, setBankTypes] = useState([])
  const [editing, setEditing] = useState(null) // null | 'new' | account

  async function load() {
    try {
      const [accountList, banks] = await Promise.all([api('/accounts'), api('/bank-types')])
      setAccounts(accountList)
      setBankTypes(banks)
    } catch (err) {
      showError(err)
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [])

  async function remove(account) {
    if (!window.confirm(`Remove “${account.custom_name}”?`)) return
    try {
      await api(`/accounts/${account.id}`, { method: 'DELETE' })
      await load()
      onChanged()
    } catch (err) {
      showError(err)
    }
  }

  if (accounts === null) return null

  if (editing) {
    return (
      <AccountForm
        account={editing === 'new' ? null : editing}
        members={members}
        bankTypes={bankTypes}
        onBack={() => setEditing(null)}
        onClose={onClose}
        onSaved={async () => {
          await load()
          onChanged()
          setEditing(null)
        }}
      />
    )
  }

  return (
    <Dialog
      title="Add your accounts"
      description={DESCRIPTION}
      onClose={onClose}
      cancelLabel={null} // accounts are saved one by one, so there's nothing to cancel
      submitLabel="Done"
      onSubmit={onClose}
      submitDisabled={accounts.length === 0}
    >
      <div className="dialog-list">
        {accounts.length === 0 && <p className="dialog-empty">No accounts yet</p>}
        {accounts.map((account) => (
          <div className="account-list-row" key={account.id}>
            <BankLogo bankType={account.bank_type} />
            <button type="button" className="account-list-name" onClick={() => setEditing(account)} aria-label={`Edit ${account.custom_name}`}>
              <strong>{account.custom_name}</strong>
              <span>{[account.owner_name ?? 'Shared', account.iban && `…${account.iban.slice(-4)}`].filter(Boolean).join(' · ')}</span>
            </button>
            <button type="button" className="icon-button" aria-label={`Remove ${account.custom_name}`} onClick={() => remove(account)}>
              <Icon name="trash" />
            </button>
          </div>
        ))}
        <button type="button" className="btn-ghost" onClick={() => setEditing('new')}>+ Add account</button>
      </div>
    </Dialog>
  )
}

export default AccountsDialog
