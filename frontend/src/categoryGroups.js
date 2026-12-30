// Which categories make sense for a row, in menu order. Money coming in under a
// spending category is a refund: it comes off that category.
export function categoryGroups(categories, direction) {
  const ofKind = (...kinds) => categories.filter((c) => kinds.includes(c.kind))
  const groups =
    direction === 'in'
      ? [
          { label: 'Income', items: ofKind('income') },
          { label: 'Not income', items: ofKind('transfer', 'invested') },
          { label: 'Refund for', items: ofKind('spending') }
        ]
      : [
          { label: 'Spending', items: ofKind('spending') },
          { label: 'Not spending', items: ofKind('transfer', 'invested') }
        ]
  return groups.filter((g) => g.items.length > 0)
}

// Neither spending nor income
export const isNeutralKind = (kind) => kind === 'transfer' || kind === 'invested'
