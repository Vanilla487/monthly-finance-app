import { getAllAccounts, createAccount, updateAccount, deleteAccount } from '../accounts.js'
import { listBankTypes, getBankLabel } from '../bankRegistry.js'
import { sendError } from '../httpError.js'

export default async function accountsRoutes(fastify) {
  fastify.get('/api/accounts', async () =>
    getAllAccounts().map((a) => ({ ...a, bankLabel: getBankLabel(a.bank_type) }))
  )

  fastify.get('/api/bank-types', async () => listBankTypes())

  fastify.post('/api/accounts', async (request, reply) => {
    try {
      return reply.code(201).send(createAccount(request.body ?? {}))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  fastify.patch('/api/accounts/:id', async (request, reply) => {
    try {
      return updateAccount(request.params.id, request.body ?? {})
    } catch (err) {
      return sendError(reply, err)
    }
  })

  fastify.delete('/api/accounts/:id', async (request, reply) => {
    try {
      deleteAccount(request.params.id)
      return reply.code(204).send()
    } catch (err) {
      return sendError(reply, err)
    }
  })
}
