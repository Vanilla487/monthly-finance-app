import Modal from './Modal'
import Icon from './Icon'

// Title, description, content and a Cancel / primary footer. Enter submits.
function Dialog({ title, description, children, onClose, cancelLabel = 'Cancel', onCancel = onClose, submitLabel, onSubmit, submitDisabled = false }) {
  return (
    <Modal onClose={onClose} size="dialog" label={title}>
      <form
        className="dialog"
        onSubmit={(e) => {
          e.preventDefault()
          if (!submitDisabled) onSubmit()
        }}
      >
        <header className="dialog-header">
          <div className="dialog-title-row">
            <h2>{title}</h2>
            <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
              <Icon name="close" />
            </button>
          </div>
          {description && <p>{description}</p>}
        </header>
        {children}
        <footer className="dialog-footer">
          {cancelLabel && <button type="button" className="btn-ghost" onClick={onCancel}>{cancelLabel}</button>}
          <button type="submit" className="btn-primary" disabled={submitDisabled}>{submitLabel}</button>
        </footer>
      </form>
    </Modal>
  )
}

export default Dialog
