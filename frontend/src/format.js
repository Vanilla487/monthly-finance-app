const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const number = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 })
const plain = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 })

// 3420.23 -> "€3,420.23", -5 -> "−€5.00"
export function formatMoney(amount) {
  const rounded = Math.round(amount * 100) / 100
  return `${rounded < 0 ? '−' : ''}€${number.format(Math.abs(rounded))}`
}

// 128.4 -> "€128", -5.2 -> "−€5", for charts and averages
export function formatWholeMoney(amount) {
  const rounded = Math.round(amount)
  return `${rounded < 0 ? '−' : ''}€${whole.format(Math.abs(rounded))}`
}

// 2021.4 -> "+€2,021", -154 -> "−€154", 0 -> "€0"
export function formatSignedMoney(amount) {
  return `${Math.round(amount) > 0 ? '+' : ''}${formatWholeMoney(amount)}`
}

// 2500 -> "€2.5k", 500 -> "€500", for chart axes
export function formatAxisMoney(amount) {
  if (Math.abs(amount) < 1000) return formatWholeMoney(amount)
  return `${amount < 0 ? '−' : ''}€${plain.format(Math.abs(amount) / 1000)}k`
}

// countLabel(1, "transaction") -> "1 transaction", countLabel(2, "entry", "entries") -> "2 entries"
export function countLabel(n, one, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}

// 20000 -> "20,000", for filling in an input
export function formatPlainNumber(amount) {
  return plain.format(amount)
}

// "2026-11" -> { name: "November", year: "2026" }
export function monthParts(month) {
  const [year, m] = month.split('-')
  return { name: MONTHS[Number(m) - 1], year }
}

// "2026-11-12" -> "12 Nov"
export function formatShortDate(isoDate) {
  const [, m, d] = isoDate.split('-').map(Number)
  return `${d} ${MONTHS[m - 1].slice(0, 3)}`
}

// ["Lewis", "Ida", "Sam"] -> "Lewis, Ida and Sam"
export function joinNames(names) {
  if (names.length < 2) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

// Reads English and German styles: "20,000", "1.234,56", "1,234.56", "12,50", "1234.5".
// A lone separator followed by exactly three digits marks thousands ("20,000" is
// twenty thousand, not twenty). Returns NaN when it isn't a number.
export function parseAmount(text) {
  const cleaned = text.trim().replace(/[\s€]/g, '')
  if (!/^-?\d[\d.,]*$/.test(cleaned)) return NaN
  const lastDot = cleaned.lastIndexOf('.')
  const lastComma = cleaned.lastIndexOf(',')
  let decimal = null
  if (lastDot >= 0 && lastComma >= 0) {
    decimal = lastDot > lastComma ? '.' : ','
  } else if (lastDot >= 0 || lastComma >= 0) {
    const separator = lastDot >= 0 ? '.' : ','
    const isThousands = new RegExp(`^-?[1-9]\\d{0,2}(\\${separator}\\d{3})+$`).test(cleaned)
    if (!isThousands) decimal = separator
  }
  const digits = decimal === ',' ? cleaned.replace(/\./g, '').replace(',', '.') : cleaned.replace(/,/g, '')
  return Number(decimal === null ? digits.replace(/\./g, '') : digits)
}
