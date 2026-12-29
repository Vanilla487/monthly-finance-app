import { getAllMembers, saveMembers } from '../members.js'
import { getSavingsStart, setSavingsStart } from '../savings.js'
import { BASE_CURRENCY, getLatestRates, setManualRate } from '../exchangeRates.js'
import { getSetting, setSetting } from '../settings.js'
import { buildMonthOverview, buildUploadMonths } from '../monthOverview.js'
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
      return { start: await setSavingsStart(request.body?.amounts ?? request.body?.amount) }
    } catch (err) {
      return sendError(reply, err)
    }
  })

  // Euros for one unit of each foreign currency in use
  fastify.get('/api/exchange-rates', async () => ({ base: BASE_CURRENCY, rates: await getLatestRates() }))

  // For when the rate can't be fetched. date: the day it's for, today when left out
  fastify.put('/api/exchange-rates/:currency', async (request, reply) => {
    try {
      return setManualRate(request.params.currency.toUpperCase(), request.body?.rate, request.body?.date)
    } catch (err) {
      return sendError(reply, err)
    }
  })

  fastify.get('/api/months', async () => buildMonthOverview(new Date(), await getLatestRates()))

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
