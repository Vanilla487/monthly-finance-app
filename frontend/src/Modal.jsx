import { useEffect } from 'react'

// Dims the page but not the sidebar, which stays usable. So it isn't aria-modal.
function Modal({ onClose, children, size = 'default', label }) {
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  function handleBackdropClick(e) {
    if (e.target === e.currentTarget) onClose()
  }

  return (
    <div className="modal-backdrop" onClick={handleBackdropClick}>
      <div className={`modal-panel modal-panel-${size}`} role="dialog" aria-label={label}>
        {children}
      </div>
    </div>
  )
}

export default Modal
