import Icon from './Icon'
import { formatMoney, joinNames, monthParts } from './format'
import { api, showError } from './api'

function ChecklistRow({ icon, title, subtitle, state, onOpen }) {
  return (
    <li className={`checklist-row ${state}`}>
      <span className="checklist-icon"><Icon name={state === 'done' ? 'check' : icon} /></span>
      <div className="checklist-text">
        <strong>{title}</strong>
        <span>{subtitle}</span>
      </div>
      <div className="checklist-action">
        {state === 'active' && <button className="btn-primary" onClick={onOpen} aria-label={`Start: ${title}`}>Start</button>}
        {state === 'done' && <button className="btn-ghost" onClick={onOpen} aria-label={`Edit: ${title}`}>Edit</button>}
        {state === 'locked' && <Icon name="lock" />}
      </div>
    </li>
  )
}

function Onboarding({ data, onOpenDialog, onUpload, onCompleted }) {
  const { members, accounts, savingsStart, months, setup } = data
  const uploadMonth = monthParts(setup.uploadMonth).name
  // Any month will do; the newest one with a statement is the one mentioned
  const started = months.find((m) => m.uploaded > 0)
  const startedName = started && monthParts(started.month).name

  const steps = [
    {
      icon: 'users',
      title: 'Add your household',
      done: members.length > 0,
      active: 'Who shares these finances',
      doneText: joinNames(members.map((m) => m.name)),
      onOpen: () => onOpenDialog('household')
    },
    {
      icon: 'landmark',
      title: 'Add your accounts',
      done: accounts.length > 0,
      locked: 'Add your household first',
      active: 'Add any account you want to log transactions for',
      doneText: `${accounts.length} ${accounts.length === 1 ? 'account' : 'accounts'}`,
      onOpen: () => onOpenDialog('accounts')
    },
    {
      icon: 'savings',
      title: 'Set your starting savings',
      done: savingsStart !== null,
      locked: 'Add an account first',
      active: 'Tell Monthly what you have today',
      doneText: savingsStart && `Your starting amount is ${formatMoney(savingsStart.amount)}`,
      onOpen: () => onOpenDialog('savings')
    },
    {
      icon: 'upload',
      title: 'Upload your first month',
      done: !!started,
      locked: 'Set your starting savings first',
      active: `${uploadMonth} is ready to upload`,
      doneText:
        started &&
        (started.uploaded === started.total
          ? `${startedName} upload is complete`
          : `${startedName}: ${started.uploaded} of ${started.total} statements`),
      onOpen: () => onUpload(started?.month ?? setup.uploadMonth)
    }
  ]

  // Each step unlocks the next one
  const firstOpen = steps.findIndex((s) => !s.done)
  const doneCount = steps.filter((s, i) => s.done && (firstOpen === -1 || i < firstOpen)).length
  const stateOf = (i) => (firstOpen === -1 || i < firstOpen ? 'done' : i === firstOpen ? 'active' : 'locked')

  async function complete() {
    try {
      await api('/setup/complete', { method: 'POST' })
      onCompleted()
    } catch (err) {
      showError(err)
    }
  }

  return (
    <section className="card get-started">
      <div className="get-started-header">
        <h2>Welcome to Monthly</h2>
        <span>{doneCount} of {steps.length} done</span>
      </div>
      <p>Set up your household once, then upload each month’s statements.</p>
      <div className="progress" role="progressbar" aria-label="Set-up progress" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneCount}>
        <span style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>
      <ul className="checklist">
        {steps.map((step, i) => {
          const state = stateOf(i)
          const subtitle = { done: step.doneText, active: step.active, locked: step.locked }[state]
          return <ChecklistRow key={step.title} icon={step.icon} title={step.title} subtitle={subtitle} state={state} onOpen={step.onOpen} />
        })}
      </ul>
      {firstOpen === -1 && (
        <div className="get-started-footer">
          <button className="btn-primary" onClick={complete}>Complete setup</button>
        </div>
      )}
    </section>
  )
}

export default Onboarding
