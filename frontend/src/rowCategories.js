// Changing categories on a list of statement rows, before anything is saved.
// Used by the upload review and by the statement view's "Needs a category".

export function categoryFields(category) {
  return {
    categoryId: category?.id ?? null,
    categoryName: category?.name ?? null,
    categoryColor: category?.color ?? null,
    categoryKind: category?.kind ?? null
  }
}

function withCategory(row, category, ruleId = null) {
  return {
    ...row,
    ...categoryFields(category),
    // Money in under a spending category is a refund (see backend/moneyFlow.js)
    isRefund: row.direction === 'in' && category?.kind === 'spending',
    ruleId,
    matchedBy: ruleId ? 'rule' : null
  }
}

export function setRowCategory(rows, key, category) {
  return rows.map((r) => (r.key === key ? withCategory(r, category) : r))
}

// Mirrors ruleMatches in backend/rules.js
function ruleMatches(rule, row) {
  if (rule.direction !== 'any' && rule.direction !== row.direction) return false
  if (rule.counterparty_iban && rule.counterparty_iban !== row.counterpartyIban) return false
  return row.rawDescription.toUpperCase().includes(rule.substring.toUpperCase())
}

// A new rule fills in the row it came from and any other row still without a category.
// Only these rows change; other saved statements are never touched.
export function applyNewRule(rows, key, rule, category) {
  return rows.map((r) =>
    r.key === key || (!r.categoryId && ruleMatches(rule, r)) ? withCategory(r, category, rule.id) : r
  )
}
