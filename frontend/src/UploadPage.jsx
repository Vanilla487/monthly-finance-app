import { useState, useRef } from 'react'
import Icon from './Icon'
import BankLogo from './BankLogo'
import { api, showError } from './api'
import { monthParts, parseAmount, formatShortDate } from './format'

// Bank exports are either UTF-8 or Windows-1252 (e.g. some apoBank exports).
// file.text() always assumes UTF-8 and would mangle umlauts in the latter.
async function readCsvText(file) {
  const bytes = await file.arrayBuffer()
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

// For files in another currency when the exchange rate can't be fetched. A browser pop-up
// for now, like showError. Returns the rate, or null when cancelled.
function askForRate({ currency, date }) {
  const question = `Monthly couldn’t get the exchange rate. How many euros was 1 ${currency} worth on ${formatShortDate(date)}?`
  let message = question
  for (;;) {
    const text = window.prompt(message)
    if (text === null) return null
    const rate = parseAmount(text)
    if (rate > 0) return rate
    message = `That isn’t a number above zero. ${question}`
  }
}

function UploadStatus({ slot }) {
  if (!slot.statementId) return <span className="upload-status">No statement yet</span>
  if (slot.uncategorizedCount > 0) {
    return <span className="badge badge-warning">{slot.uncategorizedCount} uncategorized</span>
  }
  return <span className="upload-status done"><Icon name="check" size={16} />Uploaded</span>
}

function UploadPanel({ slot, loading, onFile }) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef(null)

  if (!slot) {
    return (
      <div className="card upload-panel">
        <span className="upload-panel-icon"><Icon name="landmark" size={24} /></span>
        <h3>Select an account to start</h3>
        <p>Each account has its own statement, so there is nothing to match. Pick one from the list.</p>
      </div>
    )
  }

  function handleDrop(e) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file && !loading) onFile(file)
  }

  return (
    <div
      className={`card upload-panel ${dragging ? 'dragging' : 'ready'}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false) }}
      onDrop={handleDrop}
    >
      <span className="upload-panel-icon"><Icon name="upload" size={24} /></span>
      {dragging ? (
        <>
          <h3>Release to add the file</h3>
          <p>It will be added to {slot.accountName}.</p>
        </>
      ) : (
        <>
          <h3>{slot.statementId ? 'Replace the statement for' : 'Upload file for'} {slot.accountName}</h3>
          <p>Press upload or drag in your file.</p>
          <button className="btn-primary" disabled={loading} onClick={() => inputRef.current.click()}>
            {loading ? 'Reading…' : 'Upload'}
          </button>
        </>
      )}
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        aria-label={`Statement file for ${slot.accountName}`}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onFile(file)
          e.target.value = ''
        }}
      />
    </div>
  )
}

function monthOption({ month, uploaded, total }) {
  const { name, year } = monthParts(month)
  const status = uploaded === 0 ? '' : uploaded === total ? ' (complete)' : ` (${uploaded} of ${total})`
  return <option key={month} value={month} label={`${name} ${year}${status}`}>{name} {year}</option>
}

function UploadPage({ monthData, months, onSelectMonth, selectedAccountId, onSelectAccount, onPreview, onBack }) {
  const [loading, setLoading] = useState(false)
  const { month, accounts, uploaded, total } = monthData
  const slot = accounts.find((a) => a.accountId === selectedAccountId)

  async function handleFile(file) {
    setLoading(true)
    try {
      const csvContent = await readCsvText(file)
      const read = (exchangeRate) =>
        api('/statements/preview', { method: 'POST', body: { accountId: slot.accountId, month, csvContent, exchangeRate } })
      let preview
      try {
        preview = await read()
      } catch (err) {
        if (!err.needsRate) throw err
        const rate = askForRate(err.needsRate)
        if (rate === null) return setLoading(false)
        preview = await read(rate)
      }
      onPreview({ preview, slot, fileName: file.name })
    } catch (err) {
      showError(err)
      setLoading(false)
    }
  }

  return (
    <div className="upload-page">
      <button className="back-button" onClick={onBack}><Icon name="chevron-left" size={16} />Months</button>
      <div className="upload-columns">
        <section className="card upload-accounts">
          <header>
            <h2>
              Upload{' '}
              <span className="month-select">
                {/* Shown instead of the select's own text, so the status stays in the list */}
                <span aria-hidden="true">{monthParts(month).name} {monthParts(month).year}</span>
                <Icon name="chevron-down" size={16} />
                <select aria-label="Month to upload" value={month} disabled={loading} onChange={(e) => onSelectMonth(e.target.value)}>
                  {months.map(monthOption)}
                </select>
              </span>
            </h2>
            <span className="upload-count">{uploaded} of {total}</span>
          </header>
          {accounts.map((a) => (
            <button
              key={a.accountId}
              className={`upload-account ${a.accountId === selectedAccountId ? 'selected' : ''}`}
              aria-pressed={a.accountId === selectedAccountId}
              disabled={loading}
              onClick={() => onSelectAccount(a.accountId)}
            >
              <BankLogo bankType={a.bankType} />
              <span className="account-name">
                <strong>{a.accountName}</strong>
                <span>{a.ownerName ?? 'Shared'}</span>
              </span>
              <UploadStatus slot={a} />
            </button>
          ))}
        </section>
        <UploadPanel key={selectedAccountId} slot={slot} loading={loading} onFile={handleFile} />
      </div>
      <footer className="page-footer">
        <button className="btn-primary" onClick={onBack} disabled={uploaded === 0}>Submit</button>
      </footer>
    </div>
  )
}

export default UploadPage
