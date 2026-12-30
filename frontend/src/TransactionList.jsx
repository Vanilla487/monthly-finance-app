import { useState } from 'react'
import Icon from './Icon'
import { StatementSection, StatementRow } from './StatementParts'
import { formatMoney, formatShortDate, countLabel } from './format'

// Matches what's shown and what the bank sent, so a renamed transaction is still found
function matchesSearch(t, search) {
  const needle = search.trim().toLowerCase()
  return !needle || [t.displayName, t.rawDescription].some((text) => text?.toLowerCase().includes(needle))
}

// "2026-06-01", "2026-06-07" -> "1–7 Jun"
function weekRange({ startDate, endDate }) {
  const [start, end] = [startDate, endDate].map(formatShortDate)
  return start === end ? start : `${start.split(' ')[0]}–${end}`
}

function FilterMenu({ label, value, onChange, children }) {
  return (
    <span className="filter-menu">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>
      <Icon name="chevron-down" size={16} />
    </span>
  )
}

// One of the two lists on a statement or month ("Transactions" or "Income"), with its own filters.
function TransactionList({ title, rows, weeks, categories, badge, defaultOpen, showAccount, search, onSearch, onCategory, onOpenRow }) {
  const [open, setOpen] = useState(defaultOpen)
  const [week, setWeek] = useState('')
  const [category, setCategory] = useState('')

  const usedWeeks = weeks.filter((w) => rows.some((t) => t.date >= w.startDate && t.date <= w.endDate))
  const usedCategories = [...new Map(rows.filter((t) => t.categoryId).map((t) => [t.categoryId, t.categoryName]))]
    .sort((a, b) => a[1].localeCompare(b[1]))

  // A filter whose last row is gone falls back to showing everything
  const activeWeek = usedWeeks.find((w) => String(w.weekNumber) === week)
  const activeCategory = usedCategories.find(([id]) => String(id) === category)
  const visible = rows.filter(
    (t) =>
      (!activeWeek || (t.date >= activeWeek.startDate && t.date <= activeWeek.endDate)) &&
      (!activeCategory || t.categoryId === activeCategory[0]) &&
      matchesSearch(t, search)
  )
  const isFiltered = !!activeWeek || !!activeCategory || search.trim() !== ''
  const total = visible.reduce((sum, t) => sum + (t.direction === 'in' ? t.amount : -t.amount), 0)

  function clear() {
    setWeek('')
    setCategory('')
    onSearch('')
  }

  const filters = (
    <>
      <input type="search" className="list-search" placeholder="Search transactions" aria-label={`Search ${title.toLowerCase()}`} value={search} onChange={(e) => onSearch(e.target.value)} />
      <FilterMenu label="Week" value={activeWeek ? week : ''} onChange={setWeek}>
        <option value="">Show all</option>
        {usedWeeks.map((w) => <option key={w.weekNumber} value={w.weekNumber}>Week {w.weekNumber} ({weekRange(w)})</option>)}
      </FilterMenu>
      <FilterMenu label="Category" value={activeCategory ? category : ''} onChange={setCategory}>
        <option value="">All categories</option>
        {usedCategories.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </FilterMenu>
    </>
  )

  return (
    <StatementSection title={title} aside={open ? filters : <span className="badge">{badge}</span>} open={open} onToggle={() => setOpen(!open)} showSource showAccount={showAccount}>
      {isFiltered && (
        <p className="list-result" aria-live="polite">
          {countLabel(visible.length, 'match', 'matches')} · <strong>{formatMoney(total)}</strong>
          <button className="link-button" onClick={clear}>Clear filters</button>
        </p>
      )}
      {visible.map((t) => (
        <StatementRow key={t.id} row={t} categories={categories} showSource showAccount={showAccount} allowEmpty={false} onCategory={(c) => onCategory(t, c)} onOpen={() => onOpenRow(t)} />
      ))}
      {visible.length === 0 && <p className="list-empty">{isFiltered ? 'Nothing matches these filters.' : `No ${title.toLowerCase()} this month.`}</p>}
    </StatementSection>
  )
}

export default TransactionList
