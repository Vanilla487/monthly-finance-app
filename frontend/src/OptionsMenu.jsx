import { useState, useEffect, useRef } from 'react'
import Icon from './Icon'

// items: [{ label, onSelect, danger? }]
function OptionsMenu({ items }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    function close(e) {
      if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  return (
    <div className="nav-menu" ref={ref}>
      <button className="back-button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        Options<Icon name="chevron-down" size={16} />
      </button>
      {open && (
        <div className="category-menu" role="menu">
          {items.map((item) => (
            <button
              key={item.label}
              role="menuitem"
              className={`category-menu-item ${item.danger ? 'danger' : ''}`}
              onClick={() => { setOpen(false); item.onSelect() }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default OptionsMenu
