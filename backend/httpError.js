export function httpError(statusCode, message) {
  const err = new Error(message)
  err.statusCode = statusCode
  return err
}

// Turns an error into a JSON reply. Errors without a status are bad input (400).
export function sendError(reply, err) {
  return reply.code(err.statusCode ?? 400).send({ error: err.message })
}
