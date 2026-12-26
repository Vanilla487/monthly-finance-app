import { useId } from 'react'

export function TextField({ label, helper, ...props }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="text" autoComplete="off" {...props} />
      {helper && <small>{helper}</small>}
    </div>
  )
}

export function SelectField({ label, children, ...props }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} {...props}>{children}</select>
    </div>
  )
}
