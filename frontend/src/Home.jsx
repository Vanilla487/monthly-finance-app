import Icon from './Icon'
import BankLogo from './BankLogo'
import { formatMoney, monthParts } from './format'

const MAX_BARS = 5
const EMPTY_BARS = ['Housing & Bills', 'Groceries', 'Going Out', 'Transport']

function CategoryBars({ breakdown }) {
  // A category holding only a refund nets below zero; it can't be drawn as a bar
  const bars = breakdown.filter((c) => c.total > 0).slice(0, MAX_BARS)
  const total = breakdown.reduce((sum, c) => sum + Math.max(c.total, 0), 0)
  return (
    <div className="card-bars">
      {bars.map((c) => (
        <div className="card-bar-row" key={c.name}>
          <span className="card-bar-label">{c.name}</span>
          <div className="card-bar-track">
            {/* Square root, so small categories stay visible next to a big one */}
            <div className="card-bar-fill" style={{ width: `${Math.sqrt(c.total / total) * 100}%`, background: `var(--cat-${c.color})` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function EmptyBars() {
  return (
    <div className="card-bars">
      {EMPTY_BARS.map((name) => (
        <div className="card-bar-row" key={name}>
          <span className="card-bar-label">{name}</span>
          <div className="card-bar-track" />
        </div>
      ))}
    </div>
  )
}

function AccountCard({ slot, onOpenStatement, onUpload }) {
  const uploaded = slot.statementId !== null
  const n = slot.uncategorizedCount
  const attention = n > 0 ? `${n} ${n === 1 ? 'transaction needs' : 'transactions need'} a category` : null
  return (
    <button
      className="account-card"
      onClick={uploaded ? () => onOpenStatement(slot.statementId) : onUpload}
      aria-label={uploaded ? `Open ${slot.accountName}: ${formatMoney(slot.net, slot.currency)}${attention ? `, ${attention}` : ''}` : `Upload a statement for ${slot.accountName}`}
    >
      <span className="account-card-header">
        <BankLogo bankType={slot.bankType} />
        <span className="account-name">
          <strong>{slot.accountName}</strong>
          <span>{slot.ownerName ?? 'Shared'}</span>
        </span>
        {attention && <span className="account-card-alert" title={attention}><Icon name="alert" /></span>}
        {!uploaded && <span className="account-card-icon" title="No statement yet"><Icon name="upload" /></span>}
      </span>
      <span className="account-card-amount">{formatMoney(slot.net, slot.currency)}</span>
      {/* What an account in another currency holds, e.g. "Balance £200.00 · €230.00" */}
      {slot.closingBalance !== null && slot.currency !== 'EUR' && (
        <span className="account-card-balance">
          Balance {formatMoney(slot.closingBalance, slot.currency)}
          {slot.balanceInEuros !== null && ` · ${formatMoney(slot.balanceInEuros)}`}
        </span>
      )}
      {uploaded ? <CategoryBars breakdown={slot.categoryBreakdown} /> : <EmptyBars />}
    </button>
  )
}

function Home({ months, onOpenStatement, onUpload, onUploadOther }) {
  return (
    <div className="home">
      {months.map((m) => {
        const { name, year } = monthParts(m.month)
        const incomplete = m.uploaded < m.total
        return (
          <section className="month-section" key={m.month} aria-label={`${name} ${year}`}>
            <header className="month-header">
              <h2>{name}</h2>
              <span className="caption">{year}</span>
              {incomplete && (
                <>
                  <span className="caption month-count">{m.uploaded} of {m.total} statements</span>
                  <button className="btn-secondary" onClick={() => onUpload(m.month)}>Upload</button>
                </>
              )}
            </header>
            <div className="account-grid">
              {m.accounts.map((slot) => (
                <AccountCard
                  key={slot.accountId}
                  slot={slot}
                  onOpenStatement={onOpenStatement}
                  onUpload={() => onUpload(m.month, slot.accountId)}
                />
              ))}
            </div>
          </section>
        )
      })}
      <button className="btn-ghost upload-other" onClick={onUploadOther}>Upload another month</button>
    </div>
  )
}

export default Home
