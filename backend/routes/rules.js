import { createRule, getAllRules, updateRule, deleteRule } from '../rules.js'
import { sendError } from '../httpError.js'

export default async function rulesRoutes(fastify) {
  fastify.get('/api/rules', async () => getAllRules())

  fastify.post('/api/rules', async (request, reply) => {
    try {
      return reply.code(201).send(createRule(request.body ?? {}))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  fastify.patch('/api/rules/:id', async (request, reply) => {
    try {
      const updated = updateRule(request.params.id, request.body ?? {})
      if (!updated) {
        return reply.code(404).send({ error: `No rule found with id: ${request.params.id}` })
      }
      return updated
    } catch (err) {
      return sendError(reply, err)
    }
  })

  fastify.delete('/api/rules/:id', async (request, reply) => {
    deleteRule(request.params.id)
    return reply.code(204).send()
  })
}
