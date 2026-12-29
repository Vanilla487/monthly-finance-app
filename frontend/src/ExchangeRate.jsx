import { useState } from 'react'
import { api, showError } from './api'
import { currencySymbol, formatRate, formatShortDate, parseAmount } from './format'

// "£1 = €1.1971 on 30 Nov", or a small form when there's no rate for that day.
// rate: { rate, date, exact, isManual } or null. date: the day a typed rate is for;
// today when left out.
function ExchangeRate({ currency, rate, date, onSaved }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const value = parseAmount(text)
  const symbol = currencySymbol(currency)

  async function save() {
    setSaving(true)
    try {
      await api(`/exchange-rates/${currency}`, { method: 'PUT', body: { rate: value, date } })
      await onSaved()
      setEditing(false)
    } catch (err) {
      showError(err)
    }
    setSaving(false)
  }

  if (rate && !editing) {
    return (
      <span className="exchange-rate">
        {symbol}1 = {formatRate(rate.rate)} on {formatShortDate(rate.date)}
        {!rate.exact && ', the last rate saved'}
        {(!rate.exact || rate.isManual) && (
          <> <button type="button" className="link-button" onClick={() => { setText(String(rate.rate)); setEditing(true) }}>Change</button></>
        )}
      </span>
    )
  }

  return (
    <span className="exchange-rate">
      {!rate && 'Couldn’t get the exchange rate. '}
      <label>
        {symbol}1 = €
        <input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} placeholder="1.15" aria-label={`Euros for ${symbol}1`} />
      </label>
      <button type="button" className="link-button" onClick={save} disabled={saving || !(value > 0)}>Use this rate</button>
    </span>
  )
}

export default ExchangeRate
