import Fastify from 'fastify'
import cors from '@fastify/cors'
import './migrate.js'
import statementsRoutes from './routes/statements.js'
import rulesRoutes from './routes/rules.js'
import categoriesRoutes from './routes/categories.js'
import accountsRoutes from './routes/accounts.js'
import transactionsRoutes from './routes/transactions.js'
import householdRoutes from './routes/household.js'
import trendsRoutes from './routes/trends.js'

// Separate from index.js so tests can call the API without opening a port.
export async function buildApp(options = {}) {
  const fastify = Fastify(options)

  await fastify.register(cors, {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
  })

  await fastify.register(statementsRoutes)
  await fastify.register(rulesRoutes)
  await fastify.register(categoriesRoutes)
  await fastify.register(accountsRoutes)
  await fastify.register(transactionsRoutes)
  await fastify.register(householdRoutes)
  await fastify.register(trendsRoutes)

  fastify.get('/api/health', async () => {
    return { status: 'bombaclaaaart' }
  })

  return fastify
}
