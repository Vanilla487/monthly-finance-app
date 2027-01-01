// The sums behind the Trends page, apart from the page so they can be tested.
const sum = (list, value) => list.reduce((total, item) => total + value(item), 0)

// The periods to choose from: the last 12 months, then each calendar year with data.
// A year is "so far" until its December is in.
export function periodOptions(months) {
  const years = [...new Set(months.map((m) => m.month.slice(0, 4)))]
  const last = months.at(-1)?.month
  return [
    { key: 'recent', label: 'Last 12 months', title: 'Net over the last 12 months' },
    ...years.map((year) => {
      const ongoing = last.startsWith(year) && !last.endsWith('-12')
      return { key: year, label: ongoing ? `${year} so far` : year, title: ongoing ? `Net so far in ${year}` : `Net in ${year}` }
    })
  ]
}

export function monthsIn(months, period) {
  return period === 'recent' ? months.slice(-12) : months.filter((m) => m.month.startsWith(period))
}

// Totals and averages of a period. Every month with at least one statement counts, also
// when some accounts are missing: an account may simply not be used that month.
export function summarize(months) {
  const counted = months.filter((m) => m.hasStatements)
  const income = sum(counted, (m) => m.income)
  const outgoing = sum(counted, (m) => m.outgoing)
  const average = (total) => (counted.length > 0 ? total / counted.length : 0)
  return {
    income,
    outgoing,
    net: income - outgoing,
    invested: sum(counted, (m) => m.invested),
    averageNet: average(income - outgoing),
    averageOutgoing: average(outgoing),
    keptShare: income > 0 ? (income - outgoing) / income : null,
    highest: counted.reduce((top, m) => (!top || m.outgoing > top.outgoing ? m : top), null),
    averageOf: (categoryKey) => average(sum(counted, (m) => m.spending[categoryKey] ?? 0))
  }
}

// The savings figure at the end of the period and how it changed. `since` is the month it's
// compared with (the one before the period), or null for the starting figure.
// Returns null when the starting figure is later than the period.
export function savingsChange(allMonths, months, start) {
  const withFigure = months.filter((m) => m.savings !== null)
  if (!start || withFigure.length === 0) return null
  const before = allMonths[allMonths.indexOf(months[0]) - 1]
  const compared = before && before.savings !== null ? before : null
  const current = withFigure.at(-1).savings
  return { current, change: current - (compared ? compared.savings : start.amount), since: compared?.month ?? null }
}

// Pinned categories first, in the order they were pinned; then by average spending.
// Money without a category is listed when there is any.
export function orderCategories(categories, pins, months, summary) {
  const rank = (c) => (pins.includes(c.key) ? pins.indexOf(c.key) : pins.length)
  const all = categories.map((c) => ({ ...c, key: c.id }))
  if (months.some((m) => m.spending.uncategorized)) all.push({ key: 'uncategorized', name: 'Uncategorized', color: 'grey' })
  return all
    .map((c) => ({ ...c, pinned: pins.includes(c.key), average: summary.averageOf(c.key) }))
    .sort((a, b) => rank(a) - rank(b) || b.average - a.average)
}

// How many cards share a row, so every row is filled. A single pin takes half a row and
// has the next two cards beside it.
export function cardLayout(index, pinCount, total) {
  const perRow = (n) => (n <= 5 ? n : Math.ceil(n / Math.ceil(n / 5)))
  if (pinCount === 1 && total > 2) {
    if (index === 0) return { perRow: 2 }
    if (index <= 2) return { perRow: 4, tall: true }
    return { perRow: perRow(total - 3) }
  }
  return { perRow: index < pinCount ? pinCount : perRow(total - pinCount) }
}

// Round numbers for an axis from min to max, about `count` of them.
export function axisTicks(min, max, count = 4) {
  const raw = (max - min) / count || 1
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= raw * 0.999)
  const ticks = []
  for (let n = Math.floor(min / step); n <= Math.ceil(max / step - 1e-9); n++) ticks.push(n * step)
  return ticks
}
