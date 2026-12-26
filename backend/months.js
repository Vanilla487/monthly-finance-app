// Month arithmetic on "YYYY-MM" strings.
export function monthOf(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

// The latest finished month: the one you upload now.
export function previousMonth(date = new Date()) {
  return monthOf(new Date(date.getFullYear(), date.getMonth() - 1, 1))
}

// shiftMonth("2026-01", -1) -> "2025-12"
export function shiftMonth(month, by) {
  const [year, m] = month.split('-').map(Number)
  return monthOf(new Date(year, m - 1 + by, 1))
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function monthLabel(month) {
  const [year, m] = month.split('-').map(Number)
  return `${MONTHS[m - 1]} ${year}`
}
