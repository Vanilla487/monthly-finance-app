import { useState, useEffect } from 'react'
import Dialog from './Dialog'
import ExchangeRate from './ExchangeRate'
import { TextField } from './Field'
import { api, showError } from './api'
import { currencySymbol, parseAmount, formatPlainNumber, formatMoney } from './format'

const BASE = 'EUR'

// One field per currency the household has accounts in; the total is in euros.
function SavingsDialog({ start, accounts, onClose, onSaved }) {
  const savedParts = start?.parts ?? (start ? [{ currency: BASE, amount: start.amount, rate: 1 }] : [])
  const currencies = [...new Set([BASE, ...accounts.map((a) => a.currency), ...savedParts.map((p) => p.currency)])]
  const foreign = currencies.filter((c) => c !== BASE)

  const [texts, setTexts] = useState(() => Object.fromEntries(savedParts.map((p) => [p.currency, formatPlainNumber(p.amount)])))
  const [rates, setRates] = useState(null)
  const [saving, setSaving] = useState(false)

  async function loadRates() {
    try {
      setRates((await api('/exchange-rates')).rates)
    } catch (err) {
      showError(err)
    }
  }

  const needsRates = foreign.length > 0
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (needsRates) loadRates()
  }, [needsRates])

  // Correcting the figure keeps the rate it was first converted with (see backend/savings.js)
  const savedRate = (currency) => savedParts.find((p) => p.currency === currency)?.rate
  const rateFor = (currency) => (currency === BASE ? 1 : savedRate(currency) ?? rates?.[currency]?.rate)

  // An empty field in another currency means nothing there
  const amounts = Object.fromEntries(
    currencies.filter((c) => c === BASE || texts[c]?.trim()).map((c) => [c, parseAmount(texts[c] ?? '')])
  )
  const total = Object.entries(amounts).reduce((sum, [c, amount]) => sum + amount * rateFor(c), 0)
  const isValid = Number.isFinite(total)

  async function save() {
    setSaving(true)
    try {
      await api('/savings/start', { method: 'POST', body: { amounts } })
      onSaved()
    } catch (err) {
      showError(err)
      setSaving(false)
    }
  }

  return (
    <Dialog
      title="How much do you have right now?"
      description={needsRates
        ? 'Add up all your accounts and savings in each currency. Leave out investments.'
        : 'Add up all your accounts and savings. Leave out investments.'}
      onClose={onClose}
      submitLabel="Save starting savings"
      onSubmit={save}
      submitDisabled={saving || !isValid}
    >
      <div className="dialog-fields">
        {currencies.map((currency) => (
          <TextField
            key={currency}
            label={needsRates ? `Total in ${currency === BASE ? 'euros' : currency === 'GBP' ? 'pounds' : currency} (${currencySymbol(currency)})` : 'Total today (€)'}
            inputMode="decimal"
            value={texts[currency] ?? ''}
            onChange={(e) => setTexts({ ...texts, [currency]: e.target.value })}
            placeholder={currency === BASE ? '20,000' : '0'}
            helper={
              currency === BASE ? undefined
                : savedRate(currency) ? `Converted at ${currencySymbol(currency)}1 = €${savedRate(currency)}, the rate when you set it`
                : rates && <ExchangeRate currency={currency} rate={rates[currency] ?? null} onSaved={loadRates} />
            }
            autoFocus={currency === BASE}
          />
        ))}
        <p className="savings-total" aria-live="polite">
          {isValid ? <>This is your starting point: <strong>{formatMoney(total)}</strong></> : 'This is your starting point.'}
        </p>
      </div>
    </Dialog>
  )
}

export default SavingsDialog
