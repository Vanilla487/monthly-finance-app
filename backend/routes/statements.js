import { buildStatementPreview } from '../statementImport.js'
import { commitStatement, saveStatementCategories } from '../statementCommit.js'
import { findStatementByAccountAndMonth, getAllStatements } from '../statements.js'
import { buildStatementDetail } from '../statementDetail.js'
import { deleteStatementCascade } from '../statementDelete.js'
import { getAccountById } from '../accounts.js'
import { getRate, monthEnd } from '../exchangeRates.js'
import { sendError } from '../httpError.js'

export default async function statementsRoutes(fastify) {
  fastify.post('/api/statements/preview', async (request, reply) => {
    const { accountId, month, csvContent } = request.body

    if (!accountId || !csvContent) {
      return reply.code(400).send({
        error: 'accountId and csvContent are required'
      })
    }

    try {
      const preview = buildStatementPreview({ accountId, month, csvContent })
      return preview
    } catch (err) {
      const statusCode = err.statusCode ?? 400
      return reply.code(statusCode).send({ error: err.message })
    }
  })

  fastify.post('/api/statements', async (request, reply) => {
    const { accountId, month, transactions, fileName, closingBalance, confirmReplace } = request.body

    if (!accountId || !month || !Array.isArray(transactions)) {
      return reply.code(400).send({
        error: 'accountId, month, and transactions array are required'
      })
    }

    const existing = findStatementByAccountAndMonth(accountId, month)
    if (existing && !confirmReplace) {
      return reply.code(409).send({
        error: 'A statement already exists for this account and month',
        requiresConfirmation: true
      })
    }

    const result = commitStatement({ accountId, month, transactions, fileName, closingBalance })
    // Keeps the month-end rate from now on. Without one the statement is saved all the same
    await getRate(getAccountById(accountId).currency, monthEnd(month))
    return reply.code(201).send(result)
  })

  fastify.get('/api/statements', async () => {
    return getAllStatements()
  })

  fastify.get('/api/statements/:id', async (request, reply) => {
    try {
      return await buildStatementDetail(request.params.id)
    } catch (err) {
      const statusCode = err.statusCode ?? 400
      return reply.code(statusCode).send({ error: err.message })
    }
  })

  fastify.patch('/api/statements/:id/categories', async (request, reply) => {
    const { id } = request.params
    const changes = request.body?.changes
    if (!Array.isArray(changes)) {
      return reply.code(400).send({ error: 'changes array is required' })
    }
    try {
      saveStatementCategories(id, changes)
      return await buildStatementDetail(id)
    } catch (err) {
      return sendError(reply, err)
    }
  })

  fastify.delete('/api/statements/:id', async (request, reply) => {
    try {
      deleteStatementCascade(request.params.id)
      return reply.code(204).send()
    } catch (err) {
      const statusCode = err.statusCode ?? 400
      return reply.code(statusCode).send({ error: err.message })
    }
  })
}
