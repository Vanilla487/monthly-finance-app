// Everyone in the household, short enough for the sidebar:
// "Lewis", "Lewis & Ida", "Lewis, Ida + 1"
export function householdLabel(members) {
  const names = members.map((m) => m.name)
  if (names.length <= 2) return names.join(' & ')
  return `${names[0]}, ${names[1]} + ${names.length - 2}`
}

export function initials(name) {
  return name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()
}
