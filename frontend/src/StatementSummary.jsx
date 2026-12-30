import { isNeutralKind } from './categoryGroups'
import { formatMoney, formatWholeMoney, monthParts } from './format'

// Spending by category, largest first, with refunds taken off. Mirrors backend/moneyFlow.js.
function spendingByCategory(transactions) {
  const byCategory = new Map()
  for (const t of transactions) {
    if (isNeutralKind(t.categoryKind) || (t.direction === 'in' && !t.isRefund)) continue
    const key = t.categoryId ?? 'uncategorized'
    const entry = byCategory.get(key) ?? { key, name: t.categoryName ?? 'Uncategorized', color: t.categoryColor ?? 'grey', total: 0 }
    entry.total += t.direction === 'in' ? -t.amount : t.amount
    byCategory.set(key, entry)
  }
  return [...byCategory.values()].sort((a, b) => b.total - a.total)
}

function FlowBar({ kind, amount, max }) {
  return (
    <dd className={`flow-bar ${kind}`} style={{ width: `${max > 0 ? (Math.max(amount, 0) / max) * 100 : 0}%` }}>
      <span>{formatMoney(amount)}</span>
    </dd>
  )
}

function CategoryBars({ categories, averages }) {
  // A category holding only a refund is below zero; it can't be drawn
  const drawn = categories.filter((c) => c.total > 0)
  if (drawn.length === 0) return <p className="summary-empty">No spending this month.</p>

  const total = drawn.reduce((sum, c) => sum + c.total, 0)
  const rows = drawn.map((c) => ({ ...c, share: c.total / total, average: averages?.[c.key] ?? 0 }))
  // Square root, as on Home, so small categories stay visible. The averages share the
  // scale: a bar past its mark is always above average.
  const max = Math.max(...rows.flatMap((r) => [r.total, r.average]))
  const position = (amount) => `${Math.sqrt(amount / max) * 100}%`

  return (
    <ul className="category-bars">
      {rows.map((r) => (
        <li key={r.key} title={r.average > 0 ? `${r.name}: ${formatMoney(r.total)}, average ${formatMoney(r.average)}` : `${r.name}: ${formatMoney(r.total)}`}>
          <span className="card-bar-label">{r.name}</span>
          <span className="category-bar">
            <span style={{ width: position(r.total), background: `var(--cat-${r.color})` }} />
            {r.average > 0 && <span className="category-average" style={{ left: position(r.average) }} />}
          </span>
          <span className="category-amount">
            {formatWholeMoney(r.total)}
            {r.average > 0 && <span className="visually-hidden">, average {formatWholeMoney(r.average)}</span>}
          </span>
          <span className="category-share">{r.share < 0.01 ? '<1' : Math.round(r.share * 100)}%</span>
        </li>
      ))}
    </ul>
  )
}

// household: totals for the whole household (Month view). Otherwise the account's own
// movements, transfers included, so the result matches its card on Home.
// averages: { [categoryId]: amount }, or null while there's too little history.
// warning: what's still missing, e.g. "3 of 4 statements".
function StatementSummary({ month, transactions, averages, household = false, warning }) {
  const { name, year } = monthParts(month)
  const categories = spendingByCategory(transactions)
  const sum = (counts) => transactions.filter(counts).reduce((total, t) => total + t.amount, 0)
  const income = sum((t) => t.direction === 'in' && !(household && (t.isRefund || isNeutralKind(t.categoryKind))))
  const outgoing = household ? categories.reduce((total, c) => total + c.total, 0) : sum((t) => t.direction === 'out')
  const max = Math.max(income, outgoing)
  const hasAverages = categories.some((c) => c.total > 0 && averages?.[c.key] > 0)

  return (
    <div className="statement-summary">
      <section className="card summary-result">
        <header className="month-header">
          <h2>{name}</h2>
          <span className="caption">{year}</span>
          {warning && <span className="badge badge-warning">{warning}</span>}
        </header>
        <dl className="summary-flow">
          <dt>Net</dt>
          <dd className="summary-net">{formatMoney(income - outgoing)}</dd>
          <dt>Income</dt>
          <FlowBar kind="income" amount={income} max={max} />
          <dt>Outgoing</dt>
          <FlowBar kind="outgoing" amount={outgoing} max={max} />
        </dl>
      </section>
      <section className="card summary-spending">
        <header>
          <h3>Spending by category</h3>
          {hasAverages && <span className="average-key">Average</span>}
        </header>
        <CategoryBars categories={categories} averages={averages} />
      </section>
    </div>
  )
}

export default StatementSummary
