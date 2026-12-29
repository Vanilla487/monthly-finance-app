import { useState, useEffect } from 'react'
import Icon from './Icon'
import OptionsMenu from './OptionsMenu'
import StatementSummary from './StatementSummary'
import TransactionList from './TransactionList'
import TransactionModal from './TransactionModal'
import AddTransactionModal from './AddTransactionModal'
import { StatementFileCard, ReviewSections } from './StatementParts'
import { api, showError } from './api'
import { countLabel } from './format'

// Rows as the page edits them. `wasMatched` is the section a row starts in.
const toRows = (transactions) => transactions.map((t) => ({ ...t, key: t.id, wasMatched: t.categoryId !== null }))

// One account, one month. While rows still need a category it shows the two review
// sections, saved together with "Save statement". After that: Transactions and Income,
// where each change is saved straight away.
function StatementDetail({ statementId, onBack, onReupload, onUnsavedChange, searchTerm, onSearchChange }) {
  const [detail, setDetail] = useState(null)
  const [rows, setRows] = useState([])
  const [categories, setCategories] = useState([])
  const [rules, setRules] = useState([])
  const [incomeSearch, setIncomeSearch] = useState('')
  const [openId, setOpenId] = useState(null)
  const [adding, setAdding] = useState(false)
  const [saving, setSaving] = useState(false)

  function show(next) {
    setDetail(next)
    setRows(toRows(next.transactions))
  }

  async function reload() {
    try {
      show(await api(`/statements/${statementId}`))
    } catch (err) {
      showError(err)
    }
  }

  useEffect(() => {
    Promise.all([api(`/statements/${statementId}`), api('/categories'), api('/rules')])
      .then(([statement, categoryList, ruleList]) => {
        show(statement)
        setCategories(categoryList)
        setRules(ruleList)
      })
      .catch(showError)
  }, [statementId])

  const needsCategory = !!detail && detail.transactions.some((t) => t.categoryId === null)
  const saved = new Map(detail?.transactions.map((t) => [t.id, t]))
  const changes = rows
    .filter((r) => r.categoryId !== saved.get(r.id)?.categoryId || r.ruleId !== saved.get(r.id)?.ruleId)
    .map((r) => ({ id: r.id, categoryId: r.categoryId, ruleId: r.ruleId }))
  const hasUnsaved = needsCategory && changes.length > 0

  useEffect(() => {
    onUnsavedChange(hasUnsaved)
    return () => onUnsavedChange(false)
  }, [hasUnsaved, onUnsavedChange])

  if (!detail) return null

  const { statement, weeks } = detail

  async function saveChanges(list) {
    show(await api(`/statements/${statementId}/categories`, { method: 'PATCH', body: { changes: list } }))
  }

  // Leaves the rows alone, so unsaved category picks stay
  async function refreshStatement() {
    const { statement: next } = await api(`/statements/${statementId}`)
    setDetail((prev) => ({ ...prev, statement: next }))
  }

  async function saveStatement() {
    setSaving(true)
    try {
      await saveChanges(changes)
      setRules(await api('/rules')) // new ones may have been made along the way
    } catch (err) {
      showError(err)
    }
    setSaving(false)
  }

  async function changeCategory(row, category) {
    try {
      await saveChanges([{ id: row.id, categoryId: category.id }])
    } catch (err) {
      showError(err)
    }
  }

  async function deleteStatement() {
    if (!window.confirm('Delete this statement and all its transactions? This can’t be undone.')) return
    try {
      await api(`/statements/${statementId}`, { method: 'DELETE' })
      onBack({ force: true })
    } catch (err) {
      showError(err)
    }
  }

  // Adding a transaction reloads the statement, which would lose unsaved picks
  function addTransaction() {
    if (hasUnsaved) window.alert('Save or cancel your category changes first.')
    else setAdding(true)
  }

  const income = rows.filter((r) => r.direction === 'in')
  const outgoing = rows.filter((r) => r.direction !== 'in')
  const listProps = { currency: statement.currency, weeks, categories, onCategory: changeCategory, onOpenRow: (row) => setOpenId(row.id) }
  const openRow = rows.find((r) => r.id === openId)

  return (
    <div className="review-page">
      <div className="page-topbar">
        <button className="back-button" onClick={() => onBack()}><Icon name="chevron-left" size={16} />Months</button>
        <OptionsMenu
          items={[
            { label: 'Add transaction', onSelect: addTransaction },
            { label: 'Upload again', onSelect: () => onReupload(statement.month, statement.accountId) },
            { label: 'Delete statement', onSelect: deleteStatement, danger: true }
          ]}
        />
      </div>

      <StatementFileCard bankType={statement.bankType} accountName={statement.customName} ownerName={statement.ownerName} fileName={statement.fileName} count={rows.length} />
      <StatementSummary statement={statement} transactions={rows} onRateSaved={refreshStatement} />

      {needsCategory ? (
        <>
          <ReviewSections rows={rows} currency={statement.currency} setRows={setRows} categories={categories} />
          <footer className="page-footer">
            <button className="btn-ghost" onClick={() => onBack({ force: true })} disabled={saving}>Cancel</button>
            <button className="btn-primary" onClick={saveStatement} disabled={saving || !hasUnsaved}>{saving ? 'Saving…' : 'Save statement'}</button>
          </footer>
        </>
      ) : (
        <>
          <TransactionList title="Transactions" rows={outgoing} badge={countLabel(outgoing.length, 'transaction')} defaultOpen search={searchTerm} onSearch={onSearchChange} {...listProps} />
          <TransactionList title="Income" rows={income} badge={countLabel(income.length, 'entry', 'entries')} defaultOpen={false} search={incomeSearch} onSearch={setIncomeSearch} {...listProps} />
        </>
      )}

      {adding && (
        <AddTransactionModal
          statementId={statement.id}
          month={statement.month}
          currency={statement.currency}
          categories={categories}
          onClose={() => setAdding(false)}
          onAdded={() => { setAdding(false); reload() }}
        />
      )}
      {openRow && (
        <TransactionModal
          transaction={openRow}
          currency={statement.currency}
          rule={rules.find((r) => r.id === openRow.ruleId)}
          accountName={statement.customName}
          onClose={() => setOpenId(null)}
          onDeleted={() => { setOpenId(null); reload() }}
        />
      )}
    </div>
  )
}

export default StatementDetail
