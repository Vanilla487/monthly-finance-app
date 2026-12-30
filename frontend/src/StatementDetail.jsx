import { useState } from 'react'
import Icon from './Icon'
import OptionsMenu from './OptionsMenu'
import StatementSummary from './StatementSummary'
import TransactionSections from './TransactionSections'
import AddTransactionModal from './AddTransactionModal'
import { StatementFileCard } from './StatementParts'
import { useTransactions } from './useTransactions'
import { api, showError } from './api'

// One account, one month.
function StatementDetail({ statementId, onBack, onReupload, onUnsavedChange, searchTerm, onSearchChange }) {
  const page = useTransactions(`/statements/${statementId}`, onUnsavedChange)
  const [adding, setAdding] = useState(false)
  const { detail, rows, categories, hasUnsaved, reload } = page

  if (!detail) return null
  const { statement } = detail
  const missing = rows.filter((r) => !r.categoryId).length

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
      <StatementSummary month={statement.month} transactions={rows} averages={detail.averages} warning={missing > 0 ? `${missing} ${missing === 1 ? 'needs' : 'need'} a category` : null} />
      <TransactionSections
        page={page}
        isIncome={(r) => r.direction === 'in'}
        accountName={statement.customName}
        onCancel={() => onBack({ force: true })}
        searchTerm={searchTerm}
        onSearchChange={onSearchChange}
      />

      {adding && (
        <AddTransactionModal
          statementId={statement.id}
          month={statement.month}
          categories={categories}
          onClose={() => setAdding(false)}
          onAdded={() => { setAdding(false); reload() }}
        />
      )}
    </div>
  )
}

export default StatementDetail
