// IBANs are stored and compared without spaces, in upper case.
export function normalizeIban(value) {
  const iban = String(value ?? '').replace(/\s+/g, '').toUpperCase()
  return iban || null
}

// Standard mod-97 check: catches typos, which would otherwise silently stop
// transfers to this account from being recognised.
export function isValidIban(iban) {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false
  const rearranged = iban.slice(4) + iban.slice(0, 4)
  let remainder = 0
  for (const char of rearranged) {
    for (const digit of parseInt(char, 36).toString()) {
      remainder = (remainder * 10 + Number(digit)) % 97
    }
  }
  return remainder === 1
}
