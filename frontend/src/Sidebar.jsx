import { useState } from 'react'
import Icon from './Icon'
import { householdLabel, initials } from './householdLabel'

const SETTINGS = [
  ['household', 'Household', 'users'],
  ['accounts', 'Accounts', 'landmark'],
  ['savings', 'Starting savings', 'savings'],
  ['categories', 'Categories', 'tag'],
  ['rules', 'Rules', 'sliders']
]

const MAX_PICTURES = 3
const STORAGE_KEY = 'monthly.sidebar'

// Open or collapsed, as it was last left. Without a choice yet, collapsed when the window
// is too narrow to give up 240px. The browser can refuse storage; then it isn't remembered.
function startsCollapsed() {
  let saved = null
  try {
    saved = localStorage.getItem(STORAGE_KEY)
  } catch {
    // not remembered
  }
  return saved ? saved === 'collapsed' : window.matchMedia('(max-width: 1024px)').matches
}

function saveCollapsed(collapsed) {
  try {
    localStorage.setItem(STORAGE_KEY, collapsed ? 'collapsed' : 'open')
  } catch {
    // not remembered
  }
}

// active: 'months', 'trends' or the key of the open setting
// onTrends: null while setting up, when there's nothing to show yet
function Sidebar({ members, active, onHome, onTrends, onOpenSettings }) {
  const [collapsed, setCollapsed] = useState(startsCollapsed)
  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar'

  function toggle() {
    saveCollapsed(!collapsed)
    setCollapsed(!collapsed)
  }

  const item = (key, label, icon, onClick) => (
    <button
      key={key}
      className="sidebar-item"
      aria-current={active === key ? 'page' : undefined}
      title={collapsed ? label : undefined}
      onClick={onClick}
    >
      <Icon name={icon} />
      <span>{label}</span>
    </button>
  )

  return (
    <div className={collapsed ? 'sidebar collapsed' : 'sidebar'}>
      <header className="sidebar-header">
        <h1><button onClick={onHome}>Monthly</button></h1>
        <button className="sidebar-toggle" aria-expanded={!collapsed} aria-label={toggleLabel} title={toggleLabel} onClick={toggle}>
          <Icon name={collapsed ? 'panel-open' : 'panel-close'} />
        </button>
      </header>
      <nav aria-label="Main">
        {item('months', 'Months', 'calendar', onHome)}
        {onTrends && item('trends', 'Trends', 'trending-up', onTrends)}
        <h2 className="sidebar-label"><span>Settings</span></h2>
        {SETTINGS.map(([key, label, icon]) => item(key, label, icon, () => onOpenSettings(key)))}
      </nav>
      {members.length > 0 && (
        <div className="sidebar-household" title={members.map((m) => m.name).join(', ')}>
          <span className="sidebar-pictures" aria-hidden="true">
            {members.slice(0, MAX_PICTURES).map((m) => <span key={m.id} className="profile-picture">{initials(m.name)}</span>)}
          </span>
          <span className="sidebar-names">{householdLabel(members)}</span>
        </div>
      )}
    </div>
  )
}

export default Sidebar
