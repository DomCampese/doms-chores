import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import {
  asFields,
  type Board,
  InvalidInput,
  MAX_PEOPLE,
  readChore,
  readGoal,
  readIdea,
  readName,
  readPersonId,
  readPinned,
  readTitle,
} from '../shared/chores'
import { houseDate } from '../shared/dates'
import { createToken, houseWithPassword, houseWithToken, signedIn, type AppEnv } from './auth'
import { LIVE_PROTOCOL, liveHouse } from './live'
import { takeHit } from './rateLimit'
import * as store from './store'

const MAX_BODY_BYTES = 16_384
const WRONG_PASSWORDS = { limit: 10, windowMinutes: 15 }
// The whole house usually shares one address.
const IDEAS = { limit: 30, windowMinutes: 60 }

const conflict = (message: string) => new HTTPException(409, { message })

const today = () => houseDate(new Date())

async function readBody(c: Context<AppEnv>) {
  const body = await c.req.json().catch(() => {
    throw new InvalidInput('The request is not valid JSON.')
  })
  return asFields(body)
}

async function sendBoard(c: Context<AppEnv>) {
  const { db, features } = c.var.house
  return c.json({ ...(await store.readBoard(db, today())), features } satisfies Board)
}

const sendIdeas = async (c: Context<AppEnv>) => c.json(await store.listIdeas(c.var.house.db))

const app = new Hono<AppEnv>().basePath('/api')

app.onError((error, c) => {
  if (error instanceof InvalidInput) return c.json({ error: error.message }, 400)
  if (error instanceof HTTPException) return c.json({ error: error.message }, error.status)
  console.error(JSON.stringify({ message: 'request failed', error: String(error) }))
  return c.json({ error: 'Something broke. Try again.' }, 500)
})

app.notFound((c) => c.json({ error: 'Not found.' }, 404))

// Before the middleware, which cannot add headers to a WebSocket's answer.
app.get('/live', async (c) => {
  if (c.req.header('Upgrade') !== 'websocket') throw new HTTPException(426, { message: 'Expected a WebSocket.' })
  const [protocol, token = ''] = (c.req.header('Sec-WebSocket-Protocol') ?? '').split(/, */)
  const house = protocol === LIVE_PROTOCOL && (await houseWithToken(c.env, token))
  if (!house) throw new HTTPException(401, { message: 'Enter the password again.' })
  return liveHouse(c.env, house.id).fetch(c.req.raw)
})

app.use(
  cors({
    origin: (_, c: Context<AppEnv>) => c.env.SITE_ORIGIN,
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowHeaders: ['Authorization', 'Content-Type'],
    maxAge: 86_400,
  }),
)

app.use(async (c, next) => {
  c.header('Cache-Control', 'no-store')
  await next()
})

app.use(
  bodyLimit({
    maxSize: MAX_BODY_BYTES,
    onError: (c) => c.json({ error: 'That is too much text.' }, 413),
  }),
)

app.post('/login', async (c) => {
  const { password } = await readBody(c)
  if (typeof password !== 'string') throw new InvalidInput('Enter the password.')
  const { limit, windowMinutes } = WRONG_PASSWORDS
  const undoHit = await takeHit(c.req.raw, c.env.DB, 'login', limit, windowMinutes)
  const house = await houseWithPassword(c.env, password)
  if (!house) throw new HTTPException(401, { message: 'That is not the password.' })
  await undoHit()
  return c.json({ token: await createToken(c.env, house), house: house.id })
})

// Everything below needs the password. Every change answers with the new board or list of ideas.
app.use(signedIn)

app.use(async (c, next) => {
  await next()
  if (c.req.method !== 'GET' && c.res.ok) c.executionCtx.waitUntil(liveHouse(c.env, c.var.house.id).announceChange())
})

app.get('/board', sendBoard)

app.post('/people', async (c) => {
  const added = await store.addPerson(c.var.house.db, readName(await readBody(c)))
  if (!added) throw conflict(`The board has room for ${MAX_PEOPLE} people.`)
  return sendBoard(c)
})

app.delete('/people/:id{\\d+}', async (c) => {
  await store.removePerson(c.var.house.db, Number(c.req.param('id')))
  return sendBoard(c)
})

app.put('/goal', async (c) => {
  await store.setGoal(c.var.house.db, today(), readGoal(await readBody(c)))
  return sendBoard(c)
})

app.post('/chores', async (c) => {
  await store.addChore(c.var.house.db, readChore(await readBody(c)), today())
  return sendBoard(c)
})

// Before /chores/:id, which would match it too.
app.put('/chores/pinned', async (c) => {
  await store.pinChores(c.var.house.db, readPinned(await readBody(c)))
  return sendBoard(c)
})

app.put('/chores/:id', async (c) => {
  const found = await store.updateChore(c.var.house.db, c.req.param('id'), readChore(await readBody(c)))
  if (!found) throw new HTTPException(404, { message: 'That chore was finished or deleted.' })
  return sendBoard(c)
})

app.delete('/chores/:id', async (c) => {
  await store.deleteChore(c.var.house.db, c.req.param('id'))
  return sendBoard(c)
})

app.put('/chores/:id/claim', async (c) => {
  const personId = readPersonId(await readBody(c))
  const claimed = await store.claimChore(c.var.house.db, c.req.param('id'), personId, today())
  if (!claimed) throw conflict('Someone else got to that chore first.')
  return sendBoard(c)
})

app.delete('/chores/:id/claim', async (c) => {
  await store.releaseChore(c.var.house.db, c.req.param('id'))
  return sendBoard(c)
})

app.post('/chores/:id/finish', async (c) => {
  const finished = await store.finishChore(c.var.house.db, c.req.param('id'), today())
  if (!finished) throw conflict('That chore is already finished or was put back.')
  return sendBoard(c)
})

app.delete('/completions/:id{\\d+}', async (c) => {
  const undone = await store.undoCompletion(c.var.house.db, Number(c.req.param('id')), today())
  if (!undone) throw conflict('That was already undone, or its week is over.')
  return sendBoard(c)
})

app.post('/suggestions/skip', async (c) => {
  await store.skipSuggestion(c.var.house.db, readTitle(await readBody(c)), today())
  return sendBoard(c)
})

app.get('/ideas', sendIdeas)

app.post('/ideas', async (c) => {
  const body = await readBody(c)
  const [personId, text] = [readPersonId(body), readIdea(body)]
  await takeHit(c.req.raw, c.var.house.db, 'idea', IDEAS.limit, IDEAS.windowMinutes)
  const added = await store.addIdea(c.var.house.db, personId, text, today())
  if (!added) throw conflict('You were removed from the house. Pick your name again.')
  return sendIdeas(c)
})

app.delete('/ideas/:id{\\d+}', async (c) => {
  await store.deleteIdea(c.var.house.db, Number(c.req.param('id')))
  return sendIdeas(c)
})

export { House } from './live'
export default app
