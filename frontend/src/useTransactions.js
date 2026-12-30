import { useState, useEffect } from 'react'
import { api, showError } from './api'

// Rows as the page edits them. `wasMatched` is the section a row starts in.
const toRows = (transactions) => transactions.map((t) => ({ ...t, key: t.id, wasMatched: t.categoryId !== null }))

// Loads a statement or a month (`path`) and keeps the category changes made to it.
// While any saved row has no category, changes wait for saveAll; after that each one
// is saved straight away with changeCategory.
export function useTransactions(path, onUnsavedChange) {
  const [detail, setDetail] = useState(null)
  const [rows, setRows] = useState([])
  const [categories, setCategories] = useState([])
  const [rules, setRules] = useState([])
  const [saving, setSaving] = useState(false)

  function show(next) {
    setDetail(next)
    setRows(toRows(next.transactions))
  }

  useEffect(() => {
    Promise.all([api(path), api('/categories'), api('/rules')])
      .then(([loaded, categoryList, ruleList]) => {
        show(loaded)
        setCategories(categoryList)
        setRules(ruleList)
      })
      .catch(showError)
  }, [path])

  const needsCategory = !!detail && detail.transactions.some((t) => t.categoryId === null)
  const saved = new Map(detail?.transactions.map((t) => [t.id, t]))
  const changes = rows
    .filter((r) => r.categoryId !== saved.get(r.id)?.categoryId || r.ruleId !== saved.get(r.id)?.ruleId)
    .map((r) => ({ id: r.id, categoryId: r.categoryId, ruleId: r.ruleId }))
  const hasUnsaved = needsCategory && changes.length > 0

  useEffect(() => {
    onUnsavedChange(hasUnsaved)
    return () => onUnsavedChange(false)
  }, [hasUnsaved, onUnsavedChange])

  async function reload() {
    try {
      show(await api(path))
    } catch (err) {
      showError(err)
    }
  }

  async function saveChanges(list) {
    show(await api(`${path}/categories`, { method: 'PATCH', body: { changes: list } }))
  }

  async function saveAll() {
    setSaving(true)
    try {
      await saveChanges(changes)
      setRules(await api('/rules')) // new ones may have been made along the way
    } catch (err) {
      showError(err)
    }
    setSaving(false)
  }

  async function changeCategory(row, category) {
    try {
      await saveChanges([{ id: row.id, categoryId: category.id }])
    } catch (err) {
      showError(err)
    }
  }

  return { detail, rows, setRows, categories, rules, needsCategory, hasUnsaved, saving, reload, saveAll, changeCategory }
}
