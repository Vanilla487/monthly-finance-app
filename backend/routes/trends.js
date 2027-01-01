import { buildTrends, savePins } from '../trends.js'
import { sendError } from '../httpError.js'

export default async function trendsRoutes(fastify) {
  fastify.get('/api/trends', async () => buildTrends())

  fastify.put('/api/trends/pins', async (request, reply) => {
    try {
      return { pins: savePins(request.body?.categoryIds) }
    } catch (err) {
      return sendError(reply, err)
    }
  })
}
