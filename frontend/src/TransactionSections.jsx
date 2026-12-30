import { useState } from 'react'
import TransactionList from './TransactionList'
import TransactionModal from './TransactionModal'
import { ReviewSections } from './StatementParts'
import { countLabel } from './format'

// The lists under the month card. While rows still need a category: the two review
// sections, saved together. After that: Transactions and Income.
// page: what useTransactions returns. isIncome decides which of the two lists a row is in.
function TransactionSections({ page, isIncome, showAccount = false, accountName, onCancel, searchTerm, onSearchChange }) {
  const { detail, rows, setRows, categories, rules, needsCategory, hasUnsaved, saving, saveAll, changeCategory, reload } = page
  const [incomeSearch, setIncomeSearch] = useState('')
  const [openId, setOpenId] = useState(null)

  if (needsCategory) {
    return (
      <>
        <ReviewSections rows={rows} setRows={setRows} categories={categories} showAccount={showAccount} />
        <footer className="page-footer">
          <button className="btn-ghost" onClick={onCancel} disabled={saving}>Cancel</button>
          <button className="btn-primary" onClick={saveAll} disabled={saving || !hasUnsaved}>{saving ? 'Saving…' : 'Save statement'}</button>
        </footer>
      </>
    )
  }

  const income = rows.filter(isIncome)
  const outgoing = rows.filter((r) => !isIncome(r))
  const listProps = { weeks: detail.weeks, categories, showAccount, onCategory: changeCategory, onOpenRow: (row) => setOpenId(row.id) }
  const openRow = rows.find((r) => r.id === openId)

  return (
    <>
      <TransactionList title="Transactions" rows={outgoing} badge={countLabel(outgoing.length, 'transaction')} defaultOpen search={searchTerm} onSearch={onSearchChange} {...listProps} />
      <TransactionList title="Income" rows={income} badge={countLabel(income.length, 'entry', 'entries')} defaultOpen={false} search={incomeSearch} onSearch={setIncomeSearch} {...listProps} />
      {openRow && (
        <TransactionModal
          transaction={openRow}
          rule={rules.find((r) => r.id === openRow.ruleId)}
          accountName={openRow.accountName ?? accountName}
          onClose={() => setOpenId(null)}
          onDeleted={() => { setOpenId(null); reload() }}
        />
      )}
    </>
  )
}

export default TransactionSections
