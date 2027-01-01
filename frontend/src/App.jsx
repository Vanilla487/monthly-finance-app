import { useState, useEffect, useCallback } from 'react'
import './App.css'
import { api, showError } from './api'
import Sidebar from './Sidebar'
import Onboarding from './Onboarding'
import Home from './Home'
import UploadPage from './UploadPage'
import StatementReview from './StatementReview'
import StatementDetail from './StatementDetail'
import MonthDetail from './MonthDetail'
import Trends from './Trends'
import HouseholdDialog from './HouseholdDialog'
import AccountsDialog from './AccountsDialog'
import SavingsDialog from './SavingsDialog'
import CategoriesSettings from './CategoriesSetting'
import RulesSettings from './RulesSettings'
import Modal from './Modal'

async function loadHousehold() {
  const [setup, members, accounts, savings, months, uploadMonths] = await Promise.all([
    api('/setup'), api('/members'), api('/accounts'), api('/savings/start'), api('/months'), api('/upload-months')
  ])
  return { setup, members, accounts, savingsStart: savings.start, months, uploadMonths }
}

function App() {
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState(null)
  // { name: 'home' } | { name: 'upload', month } | { name: 'review', month, upload }
  // | { name: 'detail', statementId } | { name: 'month', month, from? } | { name: 'trends' }
  const [screen, setScreen] = useState({ name: 'home' })
  const [uploadAccountId, setUploadAccountId] = useState(null)
  const [dialog, setDialog] = useState(null) // null | 'household' | 'accounts' | 'savings' | 'categories' | 'rules'
  // Kept here (not in StatementDetail) so a search like "uber" stays applied
  // when going back and opening another month's statement.
  const [statementSearch, setStatementSearch] = useState('')
  const [trendsPeriod, setTrendsPeriod] = useState('recent') // kept when opening a month from Trends and going back
  const [hasUnsaved, setHasUnsaved] = useState(false) // category picks in the statement or month view

  const reload = useCallback(async () => {
    try {
      setData(await loadHousehold())
      setLoadError(null)
    } catch (err) {
      setLoadError(err)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload()
  }, [reload])

  if (!data) {
    return loadError ? (
      <div className="card load-error">
        <p>{loadError.message}</p>
        <button className="btn-primary" onClick={reload}>Try again</button>
      </div>
    ) : null
  }

  function confirmLeave() {
    const unsaved = screen.name === 'review' || hasUnsaved
    return !unsaved || window.confirm('Leave without saving this statement?')
  }

  // force: the screen itself already asked, or there's nothing to keep
  async function goHome({ force = false } = {}) {
    if (!force && !confirmLeave()) return
    await reload()
    setScreen({ name: 'home' })
  }

  function openTrends({ force = false } = {}) {
    if (!force && !confirmLeave()) return
    setScreen({ name: 'trends' })
  }

  function openUpload(month, accountId = null) {
    if (!confirmLeave()) return
    setUploadAccountId(accountId)
    setScreen({ name: 'upload', month })
  }

  // The next account still without a statement, so uploads can follow each other
  async function handleStatementSaved() {
    const { month } = screen
    try {
      const next = await loadHousehold()
      setData(next)
      const slots = next.uploadMonths.find((m) => m.month === month)?.accounts ?? []
      setUploadAccountId(slots.find((s) => !s.statementId)?.accountId ?? null)
    } catch (err) {
      showError(err)
    }
    setScreen({ name: 'upload', month })
  }

  // The sidebar stays usable while a dialog is open. Leaving one that way loads the data
  // again, as closing it does, because Accounts, Categories and Rules save as you go.
  function openSettings(key) {
    if (key === dialog) return
    if (dialog) reload()
    setDialog(key)
  }

  function leaveFor(open) {
    if (!confirmLeave()) return
    if (dialog) reload()
    setDialog(null)
    window.scrollTo(0, 0) // the sidebar can be used from halfway down a page
    open({ force: true })
  }

  const closeDialog = () => setDialog(null)
  const savedDialog = () => { setDialog(null); reload() }
  const uploadMonth = data.uploadMonths.find((m) => m.month === screen.month)
  // The most recent month without any statement. Months that only miss some have their own
  // Upload button on the Months page.
  const newUploadMonth = data.uploadMonths.find((m) => m.uploaded === 0) ?? data.uploadMonths[0]

  return (
    <div className="app">
      <Sidebar
        members={data.members}
        active={dialog ?? (screen.name === 'trends' ? 'trends' : 'months')}
        onHome={() => leaveFor(goHome)}
        onTrends={data.setup.completed ? () => leaveFor(openTrends) : null}
        onOpenSettings={openSettings}
      />

      <main>
        {screen.name === 'home' && !data.setup.completed && (
          <Onboarding data={data} onOpenDialog={setDialog} onUpload={openUpload} onCompleted={reload} />
        )}
        {screen.name === 'home' && data.setup.completed && (
          <Home
            months={data.months}
            onOpenMonth={(month) => setScreen({ name: 'month', month })}
            onOpenStatement={(statementId) => setScreen({ name: 'detail', statementId })}
            onUpload={openUpload}
            onUploadNew={() => openUpload(newUploadMonth.month)}
          />
        )}
        {screen.name === 'upload' && uploadMonth && (
          <UploadPage
            monthData={uploadMonth}
            months={data.uploadMonths}
            onSelectMonth={openUpload}
            selectedAccountId={uploadAccountId}
            onSelectAccount={setUploadAccountId}
            onPreview={(upload) => setScreen({ name: 'review', month: screen.month, upload })}
            onBack={() => goHome()}
          />
        )}
        {screen.name === 'review' && (
          <StatementReview
            upload={screen.upload}
            onBack={() => setScreen({ name: 'upload', month: screen.month })}
            onSaved={handleStatementSaved}
          />
        )}
        {screen.name === 'detail' && (
          <StatementDetail
            statementId={screen.statementId}
            onBack={goHome}
            onReupload={openUpload}
            onUnsavedChange={setHasUnsaved}
            searchTerm={statementSearch}
            onSearchChange={setStatementSearch}
          />
        )}
        {screen.name === 'month' && (
          <MonthDetail
            month={screen.month}
            backLabel={screen.from === 'trends' ? 'Trends' : 'Months'}
            onBack={screen.from === 'trends' ? openTrends : goHome}
            onUpload={openUpload}
            onUnsavedChange={setHasUnsaved}
            searchTerm={statementSearch}
            onSearchChange={setStatementSearch}
          />
        )}
        {screen.name === 'trends' && (
          <Trends
            period={trendsPeriod}
            onSelectPeriod={setTrendsPeriod}
            onOpenMonth={(month) => setScreen({ name: 'month', month, from: 'trends' })}
            refreshKey={data}
          />
        )}
      </main>

      {dialog === 'household' && <HouseholdDialog members={data.members} onClose={closeDialog} onSaved={savedDialog} />}
      {dialog === 'accounts' && <AccountsDialog members={data.members} onClose={closeDialog} onChanged={reload} />}
      {dialog === 'savings' && <SavingsDialog start={data.savingsStart} onClose={closeDialog} onSaved={savedDialog} />}
      {dialog === 'categories' && (
        <Modal onClose={savedDialog} label="Categories"><CategoriesSettings onBack={savedDialog} /></Modal>
      )}
      {dialog === 'rules' && (
        <Modal onClose={savedDialog} size="large" label="Rules"><RulesSettings onBack={savedDialog} /></Modal>
      )}
    </div>
  )
}

export default App
