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
      aria-label={uploaded ? `Open ${slot.accountName}: ${formatMoney(slot.net)}${attention ? `, ${attention}` : ''}` : `Upload a statement for ${slot.accountName}`}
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
      <span className="account-card-amount">{formatMoney(slot.net)}</span>
      {uploaded ? <CategoryBars breakdown={slot.categoryBreakdown} /> : <EmptyBars />}
    </button>
  )
}

function Home({ months, onOpenMonth, onOpenStatement, onUpload, onUploadNew }) {
  return (
    <div className="home">
      <header className="page-header">
        <h1>Months</h1>
        <button className="btn-primary" onClick={onUploadNew}>Upload a new month</button>
      </header>
      {months.length === 0 && <p className="card page-empty">Months show up here once you’ve saved a statement.</p>}
      {months.map((m) => {
        const { name, year } = monthParts(m.month)
        const incomplete = m.uploaded < m.total
        return (
          <section className="month-section" key={m.month} aria-label={`${name} ${year}`}>
            <header className="month-header">
              <h2>{name}</h2>
              <span className="caption">{year}</span>
              <span className="month-actions">
                {incomplete && (
                  <>
                    <span className="caption">{m.uploaded} of {m.total} statements</span>
                    <button className="btn-secondary" onClick={() => onUpload(m.month)}>Upload</button>
                  </>
                )}
                {m.uploaded > 0 && (
                  <button className="btn-primary" aria-label={`Open ${name} ${year}`} onClick={() => onOpenMonth(m.month)}>Open</button>
                )}
              </span>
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
    </div>
  )
}

export default Home
