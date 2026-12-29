const BASE_URL = 'http://localhost:3000/api'

// Calls the backend and returns the JSON reply. Throws an Error with a readable
// message (and .status, .needsRate) when something goes wrong.
export async function api(path, { method = 'GET', body } = {}) {
  let response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    })
  } catch {
    throw new Error('Monthly can’t reach its backend. Check that it’s running, then try again.')
  }
  if (response.status === 204) return null
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.error || 'Something went wrong')
    error.status = response.status
    error.needsRate = data.needsRate
    throw error
  }
  return data
}

// Default browser pop-up for now; proper error handling is designed later.
export function showError(err) {
  window.alert(err.message)
}
