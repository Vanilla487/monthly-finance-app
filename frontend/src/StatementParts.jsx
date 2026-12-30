import { useState } from 'react'
import Icon from './Icon'
import BankLogo from './BankLogo'
import { api, showError } from './api'
import { formatMoney, formatShortDate, countLabel } from './format'
import { categoryGroups, isNeutralKind } from './categoryGroups'
import { setRowCategory, applyNewRule } from './rowCategories'

function suggestSubstring(rawDescription) {
  const tokens = rawDescription.split(/\s+/)
  const allCapsToken = tokens.find((t) => t.length >= 2 && t === t.toUpperCase() && /[A-Z]/.test(t))
  return allCapsToken || tokens[0] || rawDescription
}

// Account, file name and number of transactions, above a statement
export function StatementFileCard({ bankType, accountName, ownerName, fileName, count }) {
  return (
    <section className="card review-file">
      <BankLogo bankType={bankType} />
      <span className="account-name">
        <strong>{accountName}</strong>
        <span>{ownerName ?? 'Shared'}</span>
      </span>
      <span className="review-file-name">{fileName}</span>
      <span className="review-file-count">{countLabel(count, 'transaction')}</span>
    </section>
  )
}

const gridClass = (showSource, showAccount) =>
  `review-grid ${showSource ? 'with-source' : ''} ${showAccount ? 'with-account' : ''}`

// A collapsible card with a table of transactions
export function StatementSection({ title, aside, open, onToggle, showSource = false, showAccount = false, children }) {
  return (
    <section className={`card review-section ${open ? 'open' : ''}`} aria-label={title}>
      <header className="review-section-header">
        <button className="review-section-toggle" aria-expanded={open} onClick={onToggle}>
          <Icon name={open ? 'chevron-down' : 'chevron-right'} />
          <strong>{title}</strong>
        </button>
        <span className="review-section-aside">{aside}</span>
      </header>
      {open && (
        <div className="review-table">
          <div className={`review-table-head ${gridClass(showSource, showAccount)}`}>
            <span>Date</span><span>Description</span><span>Amount</span><span>Category</span>{showAccount && <span>Account</span>}{showSource && <span>Source</span>}
          </div>
          {children}
        </div>
      )}
    </section>
  )
}

export function CategorySelect({ row, categories, onChange, allowEmpty = true }) {
  return (
    <span className={`category-select ${row.categoryId ? '' : 'empty'}`}>
      <span className="dot" style={{ background: row.categoryColor ? `var(--cat-${row.categoryColor})` : 'var(--border-strong)' }} />
      <select
        aria-label={`Category for ${row.rawDescription}`}
        value={row.categoryId ?? ''}
        onChange={(e) => onChange(categories.find((c) => String(c.id) === e.target.value) ?? null)}
      >
        {(allowEmpty || !row.categoryId) && <option value="">Select category</option>}
        {categoryGroups(categories, row.direction).map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </optgroup>
        ))}
      </select>
      <Icon name="chevron-down" size={16} />
    </span>
  )
}

// Some banks wrap the name in card numbers and dates; then the backend has already
// picked out the part that stays the same
function ruleText({ displayName, rawDescription }) {
  const isPart = displayName && displayName !== rawDescription && rawDescription.includes(displayName)
  return isPart ? displayName : suggestSubstring(rawDescription)
}

function RuleForm({ row, onSaved, onCancel }) {
  const [matchBy, setMatchBy] = useState('text')
  const [text, setText] = useState(ruleText(row))
  const [saving, setSaving] = useState(false)

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const rule = await api('/rules', {
        method: 'POST',
        body: {
          displayName: row.displayName ?? row.rawDescription,
          categoryId: row.categoryId,
          // Income only comes in; anything else can go both ways (a refund, a transfer back)
          direction: row.categoryKind === 'income' ? 'in' : 'any',
          ...(matchBy === 'iban' ? { counterpartyIban: row.counterpartyIban } : { substring: text })
        }
      })
      onSaved(rule)
    } catch (err) {
      showError(err)
      setSaving(false)
    }
  }

  return (
    <form className="rule-form" onSubmit={save}>
      <span>Always use <strong>{row.categoryName}</strong> when</span>
      {row.counterpartyIban ? (
        <select value={matchBy} onChange={(e) => setMatchBy(e.target.value)} aria-label="Match by">
          <option value="text">the description contains</option>
          <option value="iban">the other account is …{row.counterpartyIban.slice(-4)}</option>
        </select>
      ) : (
        <span>the description contains</span>
      )}
      {matchBy === 'text' && <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Text to match" autoFocus />}
      <span className="rule-form-actions">
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={saving || (matchBy === 'text' && !text.trim())}>Save rule</button>
      </span>
    </form>
  )
}

function sourceLabel(row) {
  if (row.isManual) return 'Added'
  if (!row.categoryId) return ''
  return { rule: 'Rule', 'own-account': 'Own account' }[row.matchedBy] ?? 'By hand'
}

// onOpen makes the description a button that shows the transaction's details
export function StatementRow({ row, categories, showSource = false, showAccount = false, allowEmpty, onCategory, onRuleSaved, onOpen }) {
  const [ruleOpen, setRuleOpen] = useState(false)
  const transfer = categories.find((c) => c.kind === 'transfer')
  const missedTransfer = row.ownAccountName && row.categoryKind !== 'transfer' && transfer
  const name = row.displayName ?? row.rawDescription
  const isIn = row.direction === 'in'

  return (
    <div className="review-row-group">
      <div className={`review-row ${gridClass(showSource, showAccount)}`}>
        <span className="review-date">{formatShortDate(row.date)}</span>
        <span className="review-description">
          {onOpen
            ? <button className="review-name" title={row.rawDescription} onClick={onOpen}>{name}</button>
            : <span className="review-name" title={row.rawDescription}>{name}</span>}
          {row.spaceName && row.spaceName !== 'Main Account' && <small>{row.spaceName}</small>}
          {row.isRefund && <small>Refund</small>}
          {showAccount && isNeutralKind(row.categoryKind) && <small>Not counted</small>}
          {missedTransfer && (
            <small className="review-warning">
              {isIn ? 'This came from' : 'This went to'} {row.ownAccountName}.{' '}
              <button className="link-button" onClick={() => onCategory(transfer)}>Mark as Transfer</button>
            </small>
          )}
        </span>
        <span className={`review-amount ${isIn ? 'amount-in' : ''}`}>{formatMoney(isIn ? row.amount : -row.amount)}</span>
        <span className="review-category">
          <CategorySelect row={row} categories={categories} allowEmpty={allowEmpty} onChange={(category) => { setRuleOpen(false); onCategory(category) }} />
          {onRuleSaved && row.categoryId && (
            row.ruleId
              ? <span className="rule-saved"><Icon name="check" size={16} />Rule</span>
              : !ruleOpen && <button className="link-button" onClick={() => setRuleOpen(true)}>Save as rule</button>
          )}
        </span>
        {showAccount && (
          <span className="review-account">
            <BankLogo bankType={row.bankType} />
            <span title={row.accountName}>{row.accountName}</span>
          </span>
        )}
        {showSource && <span className="caption">{sourceLabel(row)}</span>}
      </div>
      {ruleOpen && row.categoryId && (
        <RuleForm row={row} onCancel={() => setRuleOpen(false)} onSaved={(rule) => { setRuleOpen(false); onRuleSaved(rule) }} />
      )}
    </div>
  )
}

// "Matched by your rules" and "Needs a category". Each row has a `key` and `wasMatched`,
// the section it started in, so nothing jumps away while you work.
export function ReviewSections({ rows, setRows, categories, showAccount = false }) {
  const [matchedOpen, setMatchedOpen] = useState(false)
  const [needsOpen, setNeedsOpen] = useState(true)

  const matched = rows.filter((r) => r.wasMatched)
  const needs = rows.filter((r) => !r.wasMatched)
  const left = rows.filter((r) => !r.categoryId).length
  const setCategory = (key) => (category) => setRows((prev) => setRowCategory(prev, key, category))
  const applyRule = (key) => (rule) => {
    const category = categories.find((c) => c.id === rule.category_id)
    setRows((prev) => applyNewRule(prev, key, rule, category))
  }

  return (
    <>
      {matched.length > 0 && (
        <StatementSection
          title="Matched by your rules"
          aside={<span className="badge">{countLabel(matched.length, 'transaction')}</span>}
          open={matchedOpen}
          onToggle={() => setMatchedOpen(!matchedOpen)}
          showSource
          showAccount={showAccount}
        >
          {matched.map((r) => <StatementRow key={r.key} row={r} categories={categories} showSource showAccount={showAccount} onCategory={setCategory(r.key)} />)}
        </StatementSection>
      )}
      {needs.length > 0 && (
        <StatementSection
          title="Needs a category"
          aside={left > 0
            ? <>Pick a category for each <span className="badge badge-warning"><Icon name="alert" size={16} />{left} left</span></>
            : <span className="badge badge-done"><Icon name="check" size={16} />All done</span>}
          open={needsOpen}
          onToggle={() => setNeedsOpen(!needsOpen)}
          showAccount={showAccount}
        >
          {needs.map((r) => <StatementRow key={r.key} row={r} categories={categories} showAccount={showAccount} onCategory={setCategory(r.key)} onRuleSaved={applyRule(r.key)} />)}
        </StatementSection>
      )}
    </>
  )
}
