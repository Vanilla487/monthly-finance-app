import { useState, useEffect, useRef } from 'react'

const SETTINGS = [
  ['household', 'Household'],
  ['accounts', 'Accounts'],
  ['savings', 'Starting savings'],
  ['categories', 'Categories'],
  ['rules', 'Rules']
]

function initials(name) {
  return name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()
}

function NavBar({ members, onHome, onOpenSettings }) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!open) return
    function close(e) {
      if (e.type === 'keydown' ? e.key === 'Escape' : !menuRef.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  return (
    <header className="nav-bar">
      <h1><button onClick={onHome}>Monthly</button></h1>
      <nav className="nav-buttons" aria-label="Main">
        <button className="nav-item active" aria-current="page" onClick={onHome}>Months</button>
        <div className="nav-menu" ref={menuRef}>
          <button className="nav-item" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)}>Settings</button>
          {open && (
            <div className="category-menu" role="menu">
              {SETTINGS.map(([key, label]) => (
                <button key={key} role="menuitem" className="category-menu-item" onClick={() => { setOpen(false); onOpenSettings(key) }}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        {members[0] && <span className="profile-picture" aria-hidden="true">{initials(members[0].name)}</span>}
      </nav>
    </header>
  )
}

export default NavBar
