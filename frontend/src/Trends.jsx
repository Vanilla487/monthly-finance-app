import { useEffect, useState } from 'react'
import { api, showError } from './api'
import Icon from './Icon'
import { formatAxisMoney, formatMoney, formatSignedMoney, formatWholeMoney, monthParts } from './format'
import { axisTicks, cardLayout, monthsIn, orderCategories, periodOptions, savingsChange, summarize } from './trendsSummary'

const MAX_PINS = 3

const longMonth = (month) => `${monthParts(month).name} ${monthParts(month).year}`
const shortMonth = (month) => monthParts(month).name.slice(0, 3)

// The month pointed at in one chart. Charts don't share it. Without one, the chart's
// figures are about the latest month and no bar fades.
function useHover(months) {
  const [hovered, setHovered] = useState(null)
  const match = months.find((m) => m.month === hovered)
  return {
    shown: match ?? months.at(-1),
    faded: (m) => match !== undefined && m !== match,
    enter: (m) => setHovered(m.month),
    leave: () => setHovered(null)
  }
}

function SavingsCard({ allMonths, months, start }) {
  const points = months.map((m, i) => ({ ...m, x: months.length > 1 ? (i / (months.length - 1)) * 100 : 50 })).filter((m) => m.savings !== null)
  const hover = useHover(points)
  const summary = savingsChange(allMonths, months, start)

  if (!summary) {
    return (
      <section className="card trends-savings">
        <h2 className="trends-label">Savings</h2>
        <p className="summary-empty">
          {start ? `Your savings figure starts in ${longMonth(start.month)}.` : 'Add your starting savings in Settings to see them here.'}
        </p>
      </section>
    )
  }

  const figures = points.map((m) => m.savings)
  const ticks = axisTicks(Math.min(...figures), Math.max(...figures), 3)
  const y = (amount) => (1 - (amount - ticks[0]) / (ticks.at(-1) - ticks[0] || 1)) * 100
  const line = points.map((m) => `${m.x},${y(m.savings)}`).join(' ')
  const half = months.length > 1 ? 50 / (months.length - 1) : 50

  return (
    <section className="card trends-savings">
      <div>
        <h2 className="trends-label">Savings</h2>
        <p className="trends-hero">{formatWholeMoney(summary.current)}</p>
        <p className="trends-change">
          <strong className={summary.change < 0 ? 'negative' : undefined}>{formatSignedMoney(summary.change)}</strong>{' '}
          {summary.since ? `since the end of ${longMonth(summary.since)}` : 'since your starting point'}
        </p>
      </div>
      <div className="savings-chart">
        <div className="savings-plot" onMouseLeave={hover.leave} aria-hidden="true">
          {ticks.map((t) => <span key={t} className="grid-line" style={{ top: `${y(t)}%` }} />)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <polygon points={`${points[0].x},100 ${line} ${points.at(-1).x},100`} />
            <polyline points={line} />
          </svg>
          <span className="savings-marker" style={{ left: `${hover.shown.x}%` }} />
          <span className="savings-dot" style={{ left: `${hover.shown.x}%`, top: `${y(hover.shown.savings)}%` }} />
          {points.map((m) => {
            const from = Math.max(0, m.x - half)
            return <span key={m.month} className="savings-zone" style={{ left: `${from}%`, width: `${Math.min(100, m.x + half) - from}%` }} onMouseEnter={() => hover.enter(m)} />
          })}
        </div>
        <div className="savings-axis" aria-hidden="true">
          {ticks.map((t) => <span key={t} style={{ top: `${y(t)}%` }}>{formatAxisMoney(t)}</span>)}
        </div>
        <div className="savings-months">
          <span>{shortMonth(months[0].month)} {monthParts(months[0].month).year}</span>
          <strong>{longMonth(hover.shown.month)}: {formatWholeMoney(hover.shown.savings)}</strong>
          <span>{shortMonth(months.at(-1).month)} {monthParts(months.at(-1).month).year}</span>
        </div>
      </div>
    </section>
  )
}

function StatCard({ label, value, note, children }) {
  return (
    <section className="card trends-stat">
      <h2 className="trends-label">{label}</h2>
      <div className="stat-chart" aria-hidden="true">{children}</div>
      <div>
        <p className="stat-value">{value}</p>
        <p className="caption">{note}</p>
      </div>
    </section>
  )
}

function MiniBars({ months, amount, color }) {
  const max = Math.max(...months.map((m) => Math.abs(amount(m)))) || 1
  return months.map((m) => (
    <span key={m.month} style={{ height: `${(Math.abs(amount(m)) / max) * 100}%`, minHeight: amount(m) ? 2 : 0, background: `var(${color(m)})` }} />
  ))
}

function Stats({ months, summary }) {
  const { averageNet, keptShare, highest, invested, income } = summary
  const kept = Math.round((keptShare ?? 0) * 100)
  return (
    <div className="trends-stats">
      <StatCard label="Net per month" value={formatSignedMoney(averageNet)} note="on average">
        <MiniBars months={months} amount={(m) => m.net} color={(m) => (m.net < 0 ? '--chart-outgoing' : '--chart-income')} />
      </StatCard>
      <StatCard label="Kept from income" value={keptShare === null ? '–' : `${kept < 0 ? '−' : ''}${Math.abs(kept)}%`} note="net as a share of income">
        <span className="kept-track"><span style={{ width: `${Math.min(100, Math.max(0, kept))}%` }} /></span>
      </StatCard>
      <StatCard label="Highest outgoing" value={formatWholeMoney(highest?.outgoing ?? 0)} note={highest ? longMonth(highest.month) : 'no statements'}>
        <MiniBars months={months} amount={(m) => m.outgoing} color={(m) => (m === highest ? '--chart-outgoing' : '--border-strong')} />
      </StatCard>
      <StatCard label="Invested" value={formatWholeMoney(invested)} note={income > 0 ? `${Math.round((invested / income) * 100)}% of income` : 'in this period'}>
        <MiniBars months={months} amount={(m) => m.invested} color={() => '--cat-blue'} />
      </StatCard>
    </div>
  )
}

function FlowCard({ months, summary, onOpenMonth }) {
  const hover = useHover(months)
  const { shown } = hover
  const max = Math.max(...months.flatMap((m) => [m.income, m.outgoing]), 1)
  const ticks = axisTicks(0, max).filter((t) => t <= max)
  const height = (amount) => `${(Math.max(0, amount) / max) * 100}%`

  return (
    <section className="card trends-flow">
      <header>
        <h2>Income and outgoing</h2>
        <p>{longMonth(shown.month)}</p>
      </header>
      <dl className="flow-figures">
        <div><dt><span className="flow-swatch income" />Income</dt><dd>{formatWholeMoney(shown.income)}</dd></div>
        <div><dt><span className="flow-swatch outgoing" />Outgoing</dt><dd>{formatWholeMoney(shown.outgoing)}</dd></div>
        <div><dt>Net</dt><dd>{formatSignedMoney(shown.net)}</dd></div>
      </dl>
      <div className="flow-scroll">
        <div className="flow-chart" onMouseLeave={hover.leave}>
          <div className="flow-plot" aria-hidden="true">
            {ticks.map((t) => <span key={t} className="grid-line" style={{ bottom: height(t) }}><span>{formatAxisMoney(t)}</span></span>)}
          </div>
          {months.map((m) => (
            <button
              key={m.month}
              className={hover.faded(m) ? 'flow-month faded' : 'flow-month'}
              disabled={!m.hasStatements}
              onClick={() => onOpenMonth(m.month)}
              onMouseEnter={() => hover.enter(m)}
              onFocus={() => hover.enter(m)}
              onBlur={hover.leave}
              aria-label={m.hasStatements ? `Open ${longMonth(m.month)}: income ${formatMoney(m.income)}, outgoing ${formatMoney(m.outgoing)}, net ${formatMoney(m.net)}` : `${longMonth(m.month)}: no statements`}
            >
              <span className="flow-bars">
                <span className="income" style={{ height: height(m.income) }} />
                <span className="outgoing" style={{ height: height(m.outgoing) }} />
              </span>
              <span>{shortMonth(m.month)}</span>
            </button>
          ))}
          <div className="flow-plot average">
            <span className="average-line" style={{ bottom: height(summary.averageOutgoing) }}>
              <span>Average outgoing <strong>{formatWholeMoney(summary.averageOutgoing)}</strong></span>
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}

function TotalsCard({ title, summary }) {
  const { income, outgoing, net, averageNet, keptShare, invested } = summary
  const rows = [
    ['Income', formatWholeMoney(income)],
    ['Outgoing', formatWholeMoney(outgoing)],
    ['Net per month', formatSignedMoney(averageNet)],
    ['Kept from income', keptShare === null ? '–' : `${Math.round(keptShare * 100)}%`.replace('-', '−')],
    ['Invested', formatWholeMoney(invested)]
  ]
  return (
    <section className="card trends-totals">
      <header>
        <h2>{title}</h2>
        <p className="trends-hero">{formatSignedMoney(net)}</p>
      </header>
      <dl>
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </section>
  )
}

function CategoryCard({ category, months, layout, pinsFull, onTogglePin }) {
  const hover = useHover(months)
  const { key, name, color, pinned, average } = category
  const amount = (m) => Math.max(0, m.spending[key] ?? 0)
  const max = Math.max(...months.map(amount), average) || 1
  const label = `${pinned ? 'Unpin' : 'Pin'} ${name}`
  const pinHint = !pinned && pinsFull ? `Unpin another category first (up to ${MAX_PINS})` : label

  return (
    <li className={`card trends-category${pinned ? ' pinned' : ''}${layout.tall ? ' tall' : ''}`} style={{ '--per-row': layout.perRow }}>
      <header>
        <span className="category-dot" style={{ background: `var(--cat-${color})` }} />
        <h3>{name}</h3>
        {key !== 'uncategorized' && (
          <button className="pin-button" aria-pressed={pinned} aria-label={label} title={pinHint} disabled={!pinned && pinsFull} onClick={() => onTogglePin(key)}>
            <Icon name="pin" size={18} />
          </button>
        )}
      </header>
      <p className="category-figures">
        <span>{formatWholeMoney(average)}</span>
        <span className="caption">{monthParts(hover.shown.month).name} {formatWholeMoney(hover.shown.spending[key] ?? 0)}</span>
      </p>
      <div className="category-chart" onMouseLeave={hover.leave} aria-hidden="true">
        {months.map((m) => (
          <span key={m.month} className={hover.faded(m) ? 'faded' : undefined} onMouseEnter={() => hover.enter(m)}>
            <span style={{ height: `${(amount(m) / max) * 100}%`, background: `var(--cat-${color})` }} />
          </span>
        ))}
        {average > 0 && <span className="average-line" style={{ bottom: `${(average / max) * 100}%` }} />}
      </div>
    </li>
  )
}

// refreshKey: changes when something the page shows may have changed (e.g. a category
// renamed in Settings), so it loads again.
function Trends({ period, onSelectPeriod, onOpenMonth, refreshKey }) {
  const [trends, setTrends] = useState(null)

  useEffect(() => {
    let current = true
    api('/trends').then((loaded) => { if (current) setTrends(loaded) }, showError)
    return () => { current = false }
  }, [refreshKey])

  if (!trends) return null

  // Shown straight away, and put back when it can't be saved
  async function togglePin(id) {
    const { pins } = trends
    const next = pins.includes(id) ? pins.filter((p) => p !== id) : [...pins, id]
    setTrends((t) => ({ ...t, pins: next }))
    try {
      await api('/trends/pins', { method: 'PUT', body: { categoryIds: next } })
    } catch (err) {
      setTrends((t) => ({ ...t, pins }))
      showError(err)
    }
  }

  if (trends.months.length === 0) {
    return (
      <div className="trends">
        <h1>Trends</h1>
        <p className="card trends-empty">Trends show up here once you’ve saved your first statement.</p>
      </div>
    )
  }

  const periods = periodOptions(trends.months)
  const selected = periods.find((p) => p.key === period) ?? periods[0]
  const months = monthsIn(trends.months, selected.key)
  const summary = summarize(months)
  const categories = orderCategories(trends.categories, trends.pins, months, summary)

  return (
    <div className="trends">
      <header className="trends-header">
        <h1>Trends</h1>
        <div className="period-switch" role="group" aria-label="Period">
          {periods.map((p) => (
            <button key={p.key} aria-pressed={p === selected} onClick={() => onSelectPeriod(p.key)}>{p.label}</button>
          ))}
        </div>
      </header>

      <div className="trends-row">
        <SavingsCard allMonths={trends.months} months={months} start={trends.savingsStart} />
        <Stats months={months} summary={summary} />
      </div>
      <div className="trends-row">
        <FlowCard months={months} summary={summary} onOpenMonth={onOpenMonth} />
        <TotalsCard title={selected.title} summary={summary} />
      </div>

      <h2 className="trends-section-title">Average monthly spending by category</h2>
      <ul className="trends-categories">
        {categories.map((c, i) => (
          <CategoryCard
            key={c.key}
            category={c}
            months={months}
            layout={cardLayout(i, trends.pins.length, categories.length)}
            pinsFull={trends.pins.length >= MAX_PINS}
            onTogglePin={togglePin}
          />
        ))}
      </ul>
    </div>
  )
}

export default Trends
