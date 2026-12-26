import { useState, useEffect } from 'react'
import Icon from './Icon'
import BankLogo from './BankLogo'
import { api, showError } from './api'
import { formatMoney, formatShortDate } from './format'
import { categoryGroups } from './categoryGroups'

function suggestSubstring(rawDescription) {
  const tokens = rawDescription.split(/\s+/)
  const allCapsToken = tokens.find((t) => t.length >= 2 && t === t.toUpperCase() && /[A-Z]/.test(t))
  return allCapsToken || tokens[0] || rawDescription
}

function categoryFields(category) {
  return {
    categoryId: category?.id ?? null,
    categoryName: category?.name ?? null,
    categoryColor: category?.color ?? null,
    categoryKind: category?.kind ?? null
  }
}

// Mirrors ruleMatches in backend/rules.js
function ruleMatches(rule, row) {
  if (rule.direction !== 'any' && rule.direction !== row.direction) return false
  if (rule.counterparty_iban && rule.counterparty_iban !== row.counterpartyIban) return false
  return row.rawDescription.toUpperCase().includes(rule.substring.toUpperCase())
}

function CategorySelect({ row, categories, onChange }) {
  return (
    <span className={`category-select ${row.categoryId ? '' : 'empty'}`}>
      <span className="dot" style={{ background: row.categoryColor ? `var(--cat-${row.categoryColor})` : 'var(--border-strong)' }} />
      <select
        aria-label={`Category for ${row.rawDescription}`}
        value={row.categoryId ?? ''}
        onChange={(e) => onChange(categories.find((c) => String(c.id) === e.target.value) ?? null)}
      >
        <option value="">Select category</option>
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

function RuleForm({ row, onSaved, onCancel }) {
  const [matchBy, setMatchBy] = useState('text')
  const [text, setText] = useState(suggestSubstring(row.rawDescription))
  const [saving, setSaving] = useState(false)

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const rule = await api('/rules', {
        method: 'POST',
        body: {
          displayName: row.rawDescription,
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

function ReviewRow({ row, categories, showSource, onCategory, onRuleSaved }) {
  const [ruleOpen, setRuleOpen] = useState(false)
  const transfer = categories.find((c) => c.kind === 'transfer')
  const missedTransfer = row.ownAccountName && row.categoryKind !== 'transfer' && transfer

  return (
    <div className="review-row-group">
      <div className={`review-grid review-row ${showSource ? 'with-source' : ''}`}>
        <span className="review-date">{formatShortDate(row.date)}</span>
        <span className="review-description">
          <span title={row.rawDescription}>{row.rawDescription}</span>
          {row.spaceName && row.spaceName !== 'Main Account' && <small>{row.spaceName}</small>}
          {missedTransfer && (
            <small className="review-warning">
              {row.direction === 'in' ? 'This came from' : 'This went to'} {row.ownAccountName}.{' '}
              <button className="link-button" onClick={() => onCategory(transfer)}>Mark as Transfer</button>
            </small>
          )}
        </span>
        <span className={`review-amount ${row.direction === 'in' ? 'amount-in' : ''}`}>
          {row.direction === 'in' ? '+' : '−'}{formatMoney(row.amount)}
        </span>
        <span className="review-category">
          <CategorySelect row={row} categories={categories} onChange={(category) => { setRuleOpen(false); onCategory(category) }} />
          {!showSource && row.categoryId && (
            row.ruleId
              ? <span className="rule-saved"><Icon name="check" size={16} />Rule</span>
              : !ruleOpen && <button className="link-button" onClick={() => setRuleOpen(true)}>Save as rule</button>
          )}
        </span>
        {showSource && <span className="caption">{{ rule: 'Rule', 'own-account': 'Own account' }[row.matchedBy] ?? 'By hand'}</span>}
      </div>
      {ruleOpen && row.categoryId && (
        <RuleForm row={row} onCancel={() => setRuleOpen(false)} onSaved={(rule) => { setRuleOpen(false); onRuleSaved(rule) }} />
      )}
    </div>
  )
}

function ReviewSection({ title, aside, open, onToggle, showSource = false, children }) {
  return (
    <section className={`card review-section ${open ? 'open' : ''}`}>
      <button className="review-section-header" aria-expanded={open} onClick={onToggle}>
        <Icon name={open ? 'chevron-down' : 'chevron-right'} />
        <strong>{title}</strong>
        <span className="review-section-aside">{aside}</span>
      </button>
      {open && (
        <div className="review-table">
          <div className={`review-grid review-table-head ${showSource ? 'with-source' : ''}`}>
            <span>Date</span><span>Description</span><span>Amount</span><span>Category</span>{showSource && <span>Source</span>}
          </div>
          {children}
        </div>
      )}
    </section>
  )
}

const countLabel = (n) => `${n} ${n === 1 ? 'transaction' : 'transactions'}`

function StatementReview({ upload, onBack, onSaved }) {
  const { preview, slot, fileName } = upload
  const [categories, setCategories] = useState([])
  // Rows keep the section they started in, so nothing jumps away while you work
  const [rows, setRows] = useState(() => preview.transactions.map((t, i) => ({ ...t, key: i, wasMatched: !!t.matchedBy })))
  const [matchedOpen, setMatchedOpen] = useState(false)
  const [needsOpen, setNeedsOpen] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api('/categories').then(setCategories).catch(showError)
  }, [])

  const matched = rows.filter((r) => r.wasMatched)
  const needs = rows.filter((r) => !r.wasMatched)
  const left = rows.filter((r) => !r.categoryId).length

  function setCategory(key, category) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...categoryFields(category), ruleId: null, matchedBy: null } : r)))
  }

  // A new rule fills in the row it came from and any other row still without a category.
  // Only this review changes; saved statements are never touched.
  function applyRule(key, rule) {
    const category = categories.find((c) => c.id === rule.category_id)
    setRows((prev) =>
      prev.map((r) =>
        r.key === key || (!r.categoryId && ruleMatches(rule, r))
          ? { ...r, ...categoryFields(category), ruleId: rule.id, matchedBy: 'rule' }
          : r
      )
    )
  }

  async function save(confirmReplace = false) {
    setSaving(true)
    try {
      await api('/statements', {
        method: 'POST',
        body: { accountId: preview.accountId, month: preview.month, transactions: rows, confirmReplace }
      })
      onSaved()
    } catch (err) {
      if (err.status === 409 && !confirmReplace) {
        if (window.confirm(`${slot.accountName} already has a statement for this month. Replace it? Transactions you added by hand are kept.`)) {
          return save(true)
        }
      } else {
        showError(err)
      }
      setSaving(false)
    }
  }

  const renderRow = (row, showSource) => (
    <ReviewRow
      key={row.key}
      row={row}
      categories={categories}
      showSource={showSource}
      onCategory={(category) => setCategory(row.key, category)}
      onRuleSaved={(rule) => applyRule(row.key, rule)}
    />
  )

  return (
    <div className="review-page">
      <button className="back-button" onClick={onBack}><Icon name="chevron-left" size={16} />Upload</button>
      <section className="card review-intro">
        <h2>Statement review</h2>
        <p>Check how Monthly categorised the transactions from this statement.</p>
      </section>
      <section className="card review-file">
        <BankLogo bankType={slot.bankType} />
        <span className="account-name">
          <strong>{slot.accountName}</strong>
          <span>{slot.ownerName ?? 'Shared'}</span>
        </span>
        <span className="review-file-name">{fileName}</span>
        <span className="review-file-count">{countLabel(rows.length)}</span>
      </section>

      {matched.length > 0 && (
        <ReviewSection
          title="Matched by your rules"
          aside={<span className="badge">{countLabel(matched.length)}</span>}
          open={matchedOpen}
          onToggle={() => setMatchedOpen(!matchedOpen)}
          showSource
        >
          {matched.map((r) => renderRow(r, true))}
        </ReviewSection>
      )}

      {needs.length > 0 && (
        <ReviewSection
          title="Needs a category"
          aside={left > 0
            ? <>Pick a category for each <span className="badge badge-warning"><Icon name="alert" size={16} />{left} left</span></>
            : <span className="badge badge-done"><Icon name="check" size={16} />All done</span>}
          open={needsOpen}
          onToggle={() => setNeedsOpen(!needsOpen)}
        >
          {needs.map((r) => renderRow(r, false))}
        </ReviewSection>
      )}

      <footer className="page-footer">
        <button className="btn-ghost" onClick={onBack} disabled={saving}>Cancel</button>
        <button className="btn-primary" onClick={() => save()} disabled={saving}>{saving ? 'Saving…' : 'Save statement'}</button>
      </footer>
    </div>
  )
}

export default StatementReview
