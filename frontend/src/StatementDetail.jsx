import { useState, useEffect, useMemo, useRef } from 'react'
import TransactionModal from './TransactionModal'
import AddTransactionModal from './AddTransactionModal'
import BankLogo from './BankLogo'
import { formatMoney as formatAmount } from './format'
import { categoryGroups, isNeutralKind } from './categoryGroups'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const wholeFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 })

// "2,283 €" — for the large headline numbers
function formatWholeAmount(amount) {
  return `${wholeFormat.format(amount)} €`
}

// "2026-06-01" -> "Mon 1"
function formatDay(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number)
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
  return `${weekday} ${d}`
}

// "2026-06-01", "2026-06-07" -> "1–7 Jun"
function formatRange(startDate, endDate) {
  const [, m, d1] = startDate.split('-').map(Number)
  const d2 = Number(endDate.split('-')[2])
  const mon = MONTHS[m - 1].slice(0, 3)
  return d1 === d2 ? `${d1} ${mon}` : `${d1}–${d2} ${mon}`
}

const keyOf = (categoryId) => categoryId ?? 'uncategorized'

function Donut({ categoryTotals, total, hoveredKey, onHover }) {
  const size = 240
  const strokeWidth = 30
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const center = size / 2
  const hovered = categoryTotals.find((c) => keyOf(c.categoryId) === hoveredKey)

  const offsets = categoryTotals.reduce(
    (acc, cat) => [...acc, acc[acc.length - 1] + (cat.percentage / 100) * circumference],
    [0]
  )

  return (
    <div className="donut">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {categoryTotals.length === 0 && (
          <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--track)" strokeWidth={strokeWidth} />
        )}
        {categoryTotals.map((cat, i) => {
          const key = keyOf(cat.categoryId)
          const dash = (cat.percentage / 100) * circumference
          return (
            <circle
              key={key}
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={`var(--cat-${cat.color})`}
              strokeWidth={strokeWidth}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offsets[i]}
              opacity={hoveredKey === null || hoveredKey === key ? 1 : 0.25}
              transform={`rotate(-90 ${center} ${center})`}
              onMouseEnter={() => onHover(key)}
              onMouseLeave={() => onHover(null)}
            />
          )
        })}
      </svg>
      <div className="donut-center">
        <span className={hovered ? 'donut-center-value donut-center-value--category' : 'donut-center-value'}>
          {hovered ? formatAmount(hovered.total) : formatWholeAmount(total)}
        </span>
        <span className={hovered ? 'donut-center-label hidden' : 'donut-center-label'}>spent</span>
        {/* Absolutely positioned so the total doesn't shift when this appears. */}
        <span className={hovered ? 'donut-center-hint visible' : 'donut-center-hint'} aria-live="polite">
          {hovered && (
            <>
              <span className="dot" style={{ background: `var(--cat-${hovered.color})` }} />
              {hovered.name}
            </>
          )}
        </span>
      </div>
    </div>
  )
}

function DonutLegend({ categoryTotals, hoveredKey, onHover }) {
  return (
    <ul className="donut-legend">
      {categoryTotals.map((cat) => {
        const key = keyOf(cat.categoryId)
        return (
          <li
            key={key}
            className={hoveredKey !== null && hoveredKey !== key ? 'dimmed' : ''}
            onMouseEnter={() => onHover(key)}
            onMouseLeave={() => onHover(null)}
            title={cat.name}
          >
            <span className="dot" style={{ background: `var(--cat-${cat.color})` }} />
            {cat.percentage.toFixed(0)}%
          </li>
        )
      })}
    </ul>
  )
}

function CategoryBars({ categoryTotals, hoveredKey, onHover }) {
  return (
    <div className="detail-bars">
      {categoryTotals.map((cat) => {
        const key = keyOf(cat.categoryId)
        return (
          <div
            key={key}
            className={hoveredKey !== null && hoveredKey !== key ? 'detail-bar-row dimmed' : 'detail-bar-row'}
            onMouseEnter={() => onHover(key)}
            onMouseLeave={() => onHover(null)}
          >
            <span className="detail-bar-name">{cat.name}</span>
            <span className="detail-bar-track">
              <span
                className="detail-bar-fill"
                style={{ width: `${Math.sqrt(cat.percentage / 100) * 100}%`, background: `var(--cat-${cat.color})` }}
              />
            </span>
            <span className="detail-bar-amount">{formatAmount(cat.total)}</span>
          </div>
        )
      })}
    </div>
  )
}

function WeekTabs({ weeks, selectedWeek, onSelect }) {
  return (
    <div className="week-tabs" role="tablist">
      <button
        role="tab"
        aria-selected={selectedWeek === null}
        className={selectedWeek === null ? 'week-tab selected' : 'week-tab'}
        onClick={() => onSelect(null)}
      >
        Show All
      </button>
      {weeks.map((w) => (
        <button
          key={w.weekNumber}
          role="tab"
          aria-selected={selectedWeek === w.weekNumber}
          className={selectedWeek === w.weekNumber ? 'week-tab selected' : 'week-tab'}
          title={formatRange(w.startDate, w.endDate)}
          onClick={() => onSelect(w.weekNumber)}
        >
          Week {w.weekNumber}
        </button>
      ))}
    </div>
  )
}

function ListFilters({ categoryTotals, categoryFilter, onCategoryChange, searchTerm, onSearchChange, showCategory = true }) {
  const hasFilters = categoryFilter !== 'all' || searchTerm !== ''
  return (
    <div className="list-filters">
      <input
        type="search"
        className="txn-search"
        placeholder="Search transactions"
        aria-label="Search transactions"
        value={searchTerm}
        onChange={(e) => onSearchChange(e.target.value)}
      />
      {showCategory && (
        <select
          className="plain-select"
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => onCategoryChange(e.target.value)}
        >
          <option value="all">All Categories</option>
          {categoryTotals.map((cat) => (
            <option key={keyOf(cat.categoryId)} value={String(keyOf(cat.categoryId))}>
              {cat.name}
            </option>
          ))}
        </select>
      )}
      {hasFilters && (
        <button
          className="plain-button"
          onClick={() => {
            onCategoryChange('all')
            onSearchChange('')
          }}
        >
          Clear Filters
        </button>
      )}
    </div>
  )
}

// Three lists. Transfers = moves between the household's own accounts, and investments:
// neither spending nor income. Spending = the rest of the money out, plus incoming rows
// marked as refunds (which reduce it). Incoming = everything else that came in.
// Mirrors backend/moneyFlow.js.
const isTransferRow = (t) => isNeutralKind(t.categoryKind)
const isSpendingRow = (t) => !isTransferRow(t) && (t.direction !== 'in' || t.isRefund)
const isIncomingRow = (t) => !isTransferRow(t) && t.direction === 'in' && !t.isRefund
const ROWS_IN_VIEW = { spending: isSpendingRow, incoming: isIncomingRow, transfers: isTransferRow }
const spendingAmount = (t) => (t.direction === 'in' ? -t.amount : t.amount)
const signedAmount = (t) => (t.direction === 'in' ? t.amount : -t.amount)

function formatSignedAmount(t) {
  if (t.direction !== 'in') return formatAmount(t.amount)
  return `${t.isRefund ? '−' : '+'}${formatAmount(t.amount)}`
}

// The account's own movements, transfers included, so Net matches the card on Home.
function MoneySummary({ totalOut, totalIn }) {
  const net = totalIn - totalOut
  return (
    <div className="money-headline">
      <span className="money-headline-label">Net</span>
      <span className={`money-headline-net ${net < 0 ? 'amount-negative' : 'amount-in'}`}>
        {formatAmount(net)}
      </span>
      <span className="money-headline-flow">
        In {formatAmount(totalIn)} · Out {formatAmount(totalOut)}
      </span>
    </div>
  )
}

function ViewSwitch({ view, onChange, incomingCount, transferCount }) {
  return (
    <div className="view-switch" role="tablist" aria-label="Show spending, incoming or transfers">
      <button role="tab" aria-selected={view === 'spending'} className={view === 'spending' ? 'active' : ''} onClick={() => onChange('spending')}>
        Spending
      </button>
      <button role="tab" aria-selected={view === 'incoming'} className={view === 'incoming' ? 'active' : ''} onClick={() => onChange('incoming')}>
        Incoming{incomingCount > 0 ? ` (${incomingCount})` : ''}
      </button>
      {transferCount > 0 && (
        <button role="tab" aria-selected={view === 'transfers'} className={view === 'transfers' ? 'active' : ''} onClick={() => onChange('transfers')}>
          Transfers ({transferCount})
        </button>
      )}
    </div>
  )
}

// Case-insensitive match on what's shown (display name) and what the bank sent
// (raw description), so a renamed transaction is still found by its original text.
function matchesSearch(transaction, searchTerm) {
  const needle = searchTerm.trim().toLowerCase()
  if (!needle) return true
  return (
    transaction.displayName?.toLowerCase().includes(needle) ||
    transaction.rawDescription?.toLowerCase().includes(needle)
  )
}

function RuleIcon({ ruleId, rule }) {
  if (!ruleId) return null
  return (
    <span className="rule-icon" tabIndex={0} aria-label="Categorized by a rule">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
      <span className="rule-tooltip" role="tooltip">
        {rule ? (
          <>
            <span className="rule-tooltip-title">Categorized by rule</span>
            {rule.substring ? <>Description contains <strong>“{rule.substring}”</strong></> : <>Other account is <strong>…{rule.counterparty_iban?.slice(-4)}</strong></>}
          </>
        ) : (
          <span className="rule-tooltip-title">Categorized by a rule</span>
        )}
      </span>
    </span>
  )
}

function CategoryPicker({ transaction, categories, onCategoryChanged }) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    function close(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  async function handlePick(categoryId) {
    setSaving(true)
    setError(null)
    try {
      const response = await fetch(`http://localhost:3000/api/transactions/${transaction.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoryId })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Failed to update category')
      onCategoryChanged(transaction.id, data)
      setOpen(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <span className="category-picker" ref={ref}>
      <button
        className="txn-category"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title="Change category"
      >
        <span className="dot" style={{ background: `var(--cat-${transaction.categoryColor || 'grey'})` }} />
        {transaction.categoryName || 'Uncategorized'}
      </button>
      {open && (
        <div className="category-menu" role="menu">
          {categoryGroups(categories, transaction.direction).map((group) => (
            <div key={group.label} role="group" aria-label={group.label}>
              <span className="category-menu-label">{group.label}</span>
              {group.items.map((cat) => (
                <button
                  key={cat.id}
                  role="menuitem"
                  className={cat.id === transaction.categoryId ? 'category-menu-item current' : 'category-menu-item'}
                  disabled={saving}
                  onClick={() => handlePick(cat.id)}
                >
                  <span className="dot" style={{ background: `var(--cat-${cat.color})` }} />
                  {cat.name}
                </button>
              ))}
            </div>
          ))}
          {error && <p className="form-error">{error}</p>}
        </div>
      )}
    </span>
  )
}

function OverflowMenu({ onAddTransaction, onReupload, onDelete, deleting }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    function close(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  return (
    <div className="overflow-menu" ref={ref}>
      <button className="icon-button" aria-label="More actions" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
        </svg>
      </button>
      {open && (
        <div className="category-menu overflow-menu-list" role="menu">
          <button
            role="menuitem"
            className="category-menu-item"
            onClick={() => {
              setOpen(false)
              onAddTransaction()
            }}
          >
            Add transaction
          </button>
          <button
            role="menuitem"
            className="category-menu-item"
            onClick={() => {
              setOpen(false)
              onReupload()
            }}
          >
            Upload again
          </button>
          <button
            role="menuitem"
            className="category-menu-item danger"
            disabled={deleting}
            onClick={() => {
              setOpen(false)
              onDelete()
            }}
          >
            {deleting ? 'Deleting…' : 'Delete statement'}
          </button>
        </div>
      )}
    </div>
  )
}

function StatementDetail({ statementId, onBack, onReupload, searchTerm = '', onSearchChange }) {
  const [detail, setDetail] = useState(null)
  const [categories, setCategories] = useState([])
  const [rulesById, setRulesById] = useState({})
  const [hoveredKey, setHoveredKey] = useState(null)
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [selectedWeek, setSelectedWeek] = useState(null)
  const [view, setView] = useState('spending') // 'spending' | 'incoming' | 'transfers'
  const [addingTransaction, setAddingTransaction] = useState(false)
  const [openTransactionId, setOpenTransactionId] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)

  function loadDetail() {
    return fetch(`http://localhost:3000/api/statements/${statementId}`)
      .then((res) => res.json())
      .then(setDetail)
  }

  useEffect(() => {
    loadDetail()
    fetch('http://localhost:3000/api/categories')
      .then((res) => res.json())
      .then(setCategories)
    fetch('http://localhost:3000/api/rules')
      .then((res) => res.json())
      .then((rules) => setRulesById(Object.fromEntries(rules.map((r) => [r.id, r]))))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statementId])

  async function handleTransactionAdded(created) {
    setAddingTransaction(false)
    await loadDetail()
    // Show the list the new transaction landed in
    const kind = categories.find((c) => c.id === created.category_id)?.kind
    if (isNeutralKind(kind)) setView('transfers')
    else setView(created.direction === 'in' && !created.is_refund ? 'incoming' : 'spending')
  }

  // `updated` is the row as saved: its category and refund flag go together.
  function handleTransactionUpdated(transactionId, updated) {
    const category = categories.find((c) => c.id === updated.category_id)
    setDetail((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === transactionId
          ? {
              ...t,
              isRefund: !!updated.is_refund,
              categoryId: updated.category_id,
              categoryName: category?.name ?? null,
              categoryColor: category?.color ?? null,
              categoryKind: category?.kind ?? null
            }
          : t
      )
    }))
  }

  function handleTransactionDeleted(transactionId) {
    setDetail((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== transactionId)
    }))
    setOpenTransactionId(null)
  }

  async function handleDeleteStatement() {
    if (!window.confirm('Delete this statement and all its transactions? This cannot be undone.')) {
      return
    }
    setDeleting(true)
    setDeleteError(null)
    try {
      const response = await fetch(`http://localhost:3000/api/statements/${statementId}`, {
        method: 'DELETE'
      })
      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to delete statement')
      }
      onBack()
    } catch (err) {
      setDeleteError(err.message)
      setDeleting(false)
    }
  }

  const viewRows = useMemo(() => {
    if (!detail) return []
    return detail.transactions.filter(ROWS_IN_VIEW[view])
  }, [detail, view])

  const incomingCount = detail ? detail.transactions.filter(isIncomingRow).length : 0
  const transferCount = detail ? detail.transactions.filter(isTransferRow).length : 0

  // Only weeks that contain at least one transaction (in the current view) get a tab.
  const nonEmptyWeeks = useMemo(() => {
    if (!detail) return []
    return detail.weeks.filter((w) => viewRows.some((t) => t.date >= w.startDate && t.date <= w.endDate))
  }, [detail, viewRows])

  // If the selected week becomes empty (e.g. its last transaction was deleted), fall back to Show All.
  const activeWeek = nonEmptyWeeks.some((w) => w.weekNumber === selectedWeek) ? selectedWeek : null

  const inActiveWeek = useMemo(() => {
    const week = detail?.weeks.find((w) => w.weekNumber === activeWeek)
    return week ? (t) => t.date >= week.startDate && t.date <= week.endDate : () => true
  }, [detail, activeWeek])

  // Charts and Out/In/Net always describe the (week-scoped) month, whichever list is shown.
  const scopedSpending = useMemo(
    () => (detail ? detail.transactions.filter((t) => isSpendingRow(t) && inActiveWeek(t)) : []),
    [detail, inActiveWeek]
  )
  const scopedFlow = useMemo(() => {
    const rows = detail ? detail.transactions.filter(inActiveWeek) : []
    const sum = (direction) => rows.filter((t) => t.direction === direction).reduce((total, t) => total + t.amount, 0)
    return { in: sum('in'), out: sum('out') }
  }, [detail, inActiveWeek])

  const scopedTotal = useMemo(
    () => scopedSpending.reduce((sum, t) => sum + spendingAmount(t), 0),
    [scopedSpending]
  )

  // Per-category spending for the current week scope (refunds netted off), largest first.
  const categoryTotals = useMemo(() => {
    const byCategory = {}
    for (const t of scopedSpending) {
      const key = keyOf(t.categoryId)
      if (!byCategory[key]) {
        byCategory[key] = {
          categoryId: t.categoryId ?? null,
          name: t.categoryName ?? 'Uncategorized',
          color: t.categoryColor ?? 'grey',
          total: 0
        }
      }
      byCategory[key].total += spendingAmount(t)
    }
    return Object.values(byCategory)
      .map((c) => ({ ...c, percentage: scopedTotal > 0 ? (Math.max(c.total, 0) / scopedTotal) * 100 : 0 }))
      .sort((a, b) => b.total - a.total)
  }, [scopedSpending, scopedTotal])

  // A category holding only a refund nets below zero; it can't be drawn as a bar or slice.
  const chartTotals = categoryTotals.filter((c) => c.total > 0)

  const visibleTransactions = useMemo(() => {
    return viewRows.filter(
      (t) =>
        inActiveWeek(t) &&
        (view !== 'spending' || categoryFilter === 'all' || String(keyOf(t.categoryId)) === categoryFilter) &&
        matchesSearch(t, searchTerm)
    )
  }, [viewRows, inActiveWeek, view, categoryFilter, searchTerm])

  const visibleTotal = visibleTransactions.reduce(
    (sum, t) => sum + (view === 'spending' ? spendingAmount(t) : signedAmount(t)),
    0
  )

  const uncategorizedSpending = scopedSpending.filter((t) => t.categoryId == null).length
  const uncategorizedIncoming = detail
    ? detail.transactions.filter((t) => isIncomingRow(t) && inActiveWeek(t) && t.categoryId == null).length
    : 0
  const uncategorizedCount = uncategorizedSpending + uncategorizedIncoming

  if (!detail) return <p>Loading…</p>

  const openTransaction = detail.transactions.find((t) => t.id === openTransactionId)

  const [year, monthNum] = detail.statement.month.split('-')
  const monthName = MONTHS[Number(monthNum) - 1]

  return (
    <div className="statement-detail">
      <div className="detail-topbar">
        <button className="back-link" onClick={onBack}>&lt; back to months</button>
        <OverflowMenu
          onAddTransaction={() => setAddingTransaction(true)}
          onReupload={() => onReupload(detail.statement.month, detail.statement.accountId)}
          onDelete={handleDeleteStatement}
          deleting={deleting}
        />
      </div>
      {deleteError && <p className="form-error">{deleteError}</p>}

      <div className="detail-summary">
        <div className="detail-summary-left">
          <div className="detail-heading">
            <BankLogo bankType={detail.statement.bankType} className="detail-bank-badge" />
            <h2 className="detail-month">{monthName}</h2>
            <span className="detail-year">{year} · {detail.statement.customName}</span>
          </div>
          <MoneySummary totalOut={scopedFlow.out} totalIn={scopedFlow.in} />
          <CategoryBars categoryTotals={chartTotals} hoveredKey={hoveredKey} onHover={setHoveredKey} />
          {uncategorizedCount > 0 && categoryFilter !== 'uncategorized' && (
            <button
              className="uncategorized-hint"
              onClick={() => {
                if (uncategorizedSpending > 0) {
                  setView('spending')
                  setCategoryFilter('uncategorized')
                } else {
                  setView('incoming')
                }
              }}
            >
              {uncategorizedCount} uncategorized {uncategorizedCount === 1 ? 'transaction' : 'transactions'} · Review
            </button>
          )}
        </div>

        <div className="detail-summary-right">
          <Donut categoryTotals={chartTotals} total={scopedTotal} hoveredKey={hoveredKey} onHover={setHoveredKey} />
          <DonutLegend categoryTotals={chartTotals} hoveredKey={hoveredKey} onHover={setHoveredKey} />
        </div>
      </div>

      <ViewSwitch view={view} onChange={setView} incomingCount={incomingCount} transferCount={transferCount} />

      <div className="list-controls">
        <WeekTabs weeks={nonEmptyWeeks} selectedWeek={activeWeek} onSelect={setSelectedWeek} />
        <ListFilters
          categoryTotals={categoryTotals}
          categoryFilter={categoryFilter}
          onCategoryChange={setCategoryFilter}
          searchTerm={searchTerm}
          onSearchChange={onSearchChange}
          showCategory={view === 'spending'}
        />
      </div>

      {searchTerm.trim() && (
        <p className="search-summary">
          {visibleTransactions.length} {visibleTransactions.length === 1 ? 'match' : 'matches'} for “{searchTerm.trim()}” · <strong>{formatAmount(visibleTotal)}</strong>
        </p>
      )}

      <div className="txn-list">
        {visibleTransactions.map((t) => (
          <div
            className="txn-row"
            key={t.id}
            role="button"
            tabIndex={0}
            onClick={() => setOpenTransactionId(t.id)}
            onKeyDown={(e) => {
              if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault()
                setOpenTransactionId(t.id)
              }
            }}
          >
            <span className="txn-date">{formatDay(t.date)}</span>
            <span className="txn-name" title={t.rawDescription}>{t.displayName}</span>
            {/* Category picker and rule tooltip have their own interactions; don't open the modal. */}
            <span className="txn-meta" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
              <CategoryPicker transaction={t} categories={categories} onCategoryChanged={handleTransactionUpdated} />
              {t.isRefund && <span className="refund-tag">Refund</span>}
              {t.isManual && <span className="manual-tag" title="Added by hand">Added</span>}
              <RuleIcon ruleId={t.ruleId} rule={rulesById[t.ruleId]} />
            </span>
            <span className={`txn-amount ${t.direction === 'in' ? 'amount-in' : ''}`}>{formatSignedAmount(t)}</span>
          </div>
        ))}
        {visibleTransactions.length === 0 && (
          <p className="txn-empty">
            {view === 'incoming' && viewRows.length === 0
              ? 'No incoming money stored for this month. Statements uploaded before incoming was tracked need re-uploading to show it.'
              : 'No transactions match these filters.'}
          </p>
        )}
      </div>

      {addingTransaction && (
        <AddTransactionModal
          statementId={detail.statement.id}
          month={detail.statement.month}
          categories={categories}
          onClose={() => setAddingTransaction(false)}
          onAdded={handleTransactionAdded}
        />
      )}

      {openTransaction && (
        <TransactionModal
          transaction={openTransaction}
          rule={rulesById[openTransaction.ruleId]}
          accountName={detail.statement.customName}
          onClose={() => setOpenTransactionId(null)}
          onDeleted={handleTransactionDeleted}
          onUpdated={handleTransactionUpdated}
        />
      )}
    </div>
  )
}

export default StatementDetail
