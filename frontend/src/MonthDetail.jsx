import Icon from './Icon'
import OptionsMenu from './OptionsMenu'
import StatementSummary from './StatementSummary'
import TransactionSections from './TransactionSections'
import { useTransactions } from './useTransactions'

// One month, every account. Transfers between the household's own accounts aren't here
// at all (the backend leaves them out). Refunds sit under Transactions, because they
// come off Outgoing, so each list adds up to its total in the month card.
function MonthDetail({ month, backLabel, onBack, onUpload, onUnsavedChange, searchTerm, onSearchChange }) {
  const page = useTransactions(`/months/${month}`, onUnsavedChange)
  const { detail, rows } = page

  if (!detail) return null
  const { uploaded, expected } = detail

  return (
    <div className="review-page">
      <div className="page-topbar">
        <button className="back-button" onClick={() => onBack()}><Icon name="chevron-left" size={16} />{backLabel}</button>
        <OptionsMenu items={[{ label: 'Upload statements', onSelect: () => onUpload(month) }]} />
      </div>

      <StatementSummary month={month} transactions={rows} averages={detail.averages} household warning={uploaded < expected ? `${uploaded} of ${expected} statements` : null} />
      <TransactionSections
        page={page}
        isIncome={(r) => r.direction === 'in' && !r.isRefund}
        showAccount
        onCancel={() => onBack({ force: true })}
        searchTerm={searchTerm}
        onSearchChange={onSearchChange}
      />
    </div>
  )
}

export default MonthDetail
