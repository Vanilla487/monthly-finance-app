import { useState } from 'react'
import ExchangeRate from './ExchangeRate'
import { formatMoney, formatWholeMoney, monthParts } from './format'

const SIZE = 200
const RING = 25
const RADIUS = (SIZE - RING) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

const keyOf = (categoryId) => categoryId ?? 'uncategorized'

const isNeutral = (t) => t.categoryKind === 'transfer' || t.categoryKind === 'invested'

// Spending by category, largest first, with refunds taken off. Mirrors backend/moneyFlow.js.
function spendingByCategory(transactions) {
  const byCategory = new Map()
  for (const t of transactions) {
    if (isNeutral(t) || (t.direction === 'in' && !t.isRefund)) continue
    const key = keyOf(t.categoryId)
    const entry = byCategory.get(key) ?? { key, name: t.categoryName ?? 'Uncategorized', color: t.categoryColor ?? 'grey', total: 0 }
    entry.total += t.direction === 'in' ? -t.amount : t.amount
    byCategory.set(key, entry)
  }
  return [...byCategory.values()].sort((a, b) => b.total - a.total)
}

// For accounts in another currency: what's in it, also in euros
function Balance({ statement, onRateSaved }) {
  const { currency, closingBalance, balanceRate, balanceDay } = statement
  if (currency === 'EUR' || closingBalance === null) return null
  return (
    <div className="summary-balance">
      <span>
        Balance <strong>{formatMoney(closingBalance, currency)}</strong>
        {balanceRate && <> · {formatMoney(closingBalance * balanceRate.rate)}</>}
      </span>
      <ExchangeRate currency={currency} rate={balanceRate} date={balanceDay} onSaved={onRateSaved} />
    </div>
  )
}

function Donut({ currency, slices, total, hovered, onHover }) {
  // Where each slice starts: the sum of the shares before it
  const starts = slices.map((_, i) => slices.slice(0, i).reduce((sum, s) => sum + s.share, 0))
  const value = formatMoney(hovered ? hovered.total : total, currency)
  return (
    <div className="summary-donut">
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`Total spend ${formatMoney(total, currency)}`}>
        {slices.length === 0 && <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke="var(--track)" strokeWidth={RING} />}
        {slices.map((s, i) => (
          <circle
            key={s.key}
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke={`var(--cat-${s.color})`}
            strokeWidth={RING}
            strokeDasharray={`${s.share * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
            strokeDashoffset={-starts[i] * CIRCUMFERENCE}
            opacity={!hovered || hovered.key === s.key ? 1 : 0.25}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            onMouseEnter={() => onHover(s.key)}
            onMouseLeave={() => onHover(null)}
          />
        ))}
      </svg>
      <div className="summary-donut-center">
        <strong className={value.length > 9 ? 'long' : ''}>{value}</strong>
        <span>{hovered ? hovered.name : 'Total spend'}</span>
      </div>
    </div>
  )
}

function StatementSummary({ statement, transactions, onRateSaved }) {
  const { month, currency } = statement
  const [hoveredKey, setHoveredKey] = useState(null)
  const { name, year } = monthParts(month)

  // Every movement on the account, transfers included, so the result matches Home
  const sum = (direction) => transactions.filter((t) => t.direction === direction).reduce((total, t) => total + t.amount, 0)
  const income = sum('in')
  const outgoing = sum('out')

  const categories = spendingByCategory(transactions)
  const totalSpend = categories.reduce((total, c) => total + c.total, 0)
  // A category holding only a refund is below zero; it can't be drawn
  const drawn = categories.filter((c) => c.total > 0)
  const drawnTotal = drawn.reduce((total, c) => total + c.total, 0)
  const slices = drawn.map((c) => ({ ...c, share: c.total / drawnTotal }))
  const hovered = slices.find((s) => s.key === hoveredKey) ?? null

  const rowProps = (s) => ({
    className: hovered && hovered.key !== s.key ? 'dimmed' : '',
    onMouseEnter: () => setHoveredKey(s.key),
    onMouseLeave: () => setHoveredKey(null)
  })

  return (
    <section className="card statement-summary">
      <header className="month-header">
        <h2>{name}</h2>
        <span className="caption">{year}</span>
      </header>
      <div className="summary-body">
        <div className="summary-left">
          <p className="summary-net">{formatMoney(income - outgoing, currency)}</p>
          <dl className="summary-flow">
            <div><dt>Income</dt><dd className="amount-in">{formatMoney(income, currency)}</dd></div>
            <div><dt>Outgoing</dt><dd className="amount-negative">{formatMoney(outgoing, currency)}</dd></div>
          </dl>
          <Balance statement={statement} onRateSaved={onRateSaved} />
          <ul className="summary-bars">
            {slices.map((s) => (
              <li key={s.key} {...rowProps(s)}>
                <span className="card-bar-label" title={s.name}>{s.name}</span>
                <span className="card-bar-track">
                  {/* Square root, as on Home, so small categories stay visible */}
                  <span className="card-bar-fill" style={{ width: `${Math.sqrt(s.share) * 100}%`, background: `var(--cat-${s.color})` }} />
                </span>
                <span>{formatWholeMoney(s.total, currency)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="summary-right">
          <Donut currency={currency} slices={slices} total={totalSpend} hovered={hovered} onHover={setHoveredKey} />
          <ul className="summary-legend">
            {slices.map((s) => (
              <li key={s.key} {...rowProps(s)} title={s.name}>
                <span className="dot" style={{ background: `var(--cat-${s.color})` }} />
                <span className="visually-hidden">{s.name} </span>
                {s.share < 0.01 ? '<1' : Math.round(s.share * 100)}%
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

export default StatementSummary
