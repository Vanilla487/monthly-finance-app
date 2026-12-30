import { getAllMembers, saveMembers } from '../members.js'
import { getSavingsStart, setSavingsStart } from '../savings.js'
import { getSetting, setSetting } from '../settings.js'
import { buildMonthOverview, buildUploadMonths } from '../monthOverview.js'
import { buildMonthDetail, statementIdsIn } from '../monthDetail.js'
import { saveCategories } from '../statementCommit.js'
import { previousMonth } from '../months.js'
import { sendError } from '../httpError.js'

export default async function householdRoutes(fastify) {
  fastify.get('/api/members', async () => getAllMembers())

  fastify.put('/api/members', async (request, reply) => {
    try {
      return saveMembers(request.body?.members)
    } catch (err) {
      return sendError(reply, err)
    }
  })

  fastify.get('/api/savings/start', async () => ({ start: getSavingsStart() }))

  fastify.post('/api/savings/start', async (request, reply) => {
    try {
      return { start: setSavingsStart(request.body?.amount) }
    } catch (err) {
      return sendError(reply, err)
    }
  })

  fastify.get('/api/months', async () => buildMonthOverview())

  fastify.get('/api/months/:month', async (request, reply) => {
    try {
      return buildMonthDetail(request.params.month)
    } catch (err) {
      return sendError(reply, err)
    }
  })

  fastify.patch('/api/months/:month/categories', async (request, reply) => {
    const { month } = request.params
    const changes = request.body?.changes
    if (!Array.isArray(changes)) {
      return reply.code(400).send({ error: 'changes array is required' })
    }
    try {
      saveCategories(statementIdsIn(month), changes)
      return buildMonthDetail(month)
    } catch (err) {
      return sendError(reply, err)
    }
  })

  fastify.get('/api/upload-months', async () => buildUploadMonths())

  // uploadMonth: the latest finished month, the one the first upload is for
  fastify.get('/api/setup', async () => ({
    completed: getSetting('setup_completed') === '1',
    uploadMonth: previousMonth()
  }))

  fastify.post('/api/setup/complete', async () => {
    setSetting('setup_completed', '1')
    return { completed: true }
  })
}
