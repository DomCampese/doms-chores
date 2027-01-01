import { applyD1Migrations, createExecutionContext, reset, waitOnExecutionContext } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import type { D1Migration } from '@cloudflare/vitest-plugin'
import { sign as signToken } from 'hono/jwt'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Board, Idea } from '../shared/chores'
import worker from '../worker/index'
import { LIVE_PROTOCOL } from '../worker/live'

const MONDAY = '2027-01-04'
const TUESDAY = '2027-01-05'
const THURSDAY = '2027-01-07'
const NEXT_MONDAY = '2027-01-11'

let token = ''

const sign = (payload: { exp: number; house?: string }, secret: string) => signToken(payload, secret, 'HS256')

const setDay = (date: string) => vi.setSystemTime(new Date(`${date}T17:00:00Z`))

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  setDay(MONDAY)
  const { TEST_MIGRATIONS } = env as unknown as { TEST_MIGRATIONS: D1Migration[] }
  for (const db of [env.DB, env.DB_2]) await applyD1Migrations(db, TEST_MIGRATIONS)
  token = await logIn()
})

afterEach(async () => {
  vi.useRealTimers()
  await reset()
})

async function makeRequest(method: string, path: string, options: { token?: string; body?: unknown; env?: Env } = {}) {
  const ctx = createExecutionContext()
  const response = await worker.fetch(
    new Request<unknown, IncomingRequestCfProperties>(`https://api.test/api/${path}`, {
      method,
      headers: { Authorization: `Bearer ${options.token ?? token}`, 'CF-Connecting-IP': '192.0.2.1' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
    options.env ?? env,
    ctx,
  )
  await waitOnExecutionContext(ctx)
  return response
}

async function logIn(password = 'test-house') {
  const response = await makeRequest('POST', 'login', { body: { password } })
  return (await response.json<{ token: string }>()).token
}

async function change(method: string, path: string, body?: unknown) {
  const response = await makeRequest(method, path, { body })
  expect(response.status).toBe(200)
  return response.json<Board>()
}

const loadBoard = () => change('GET', 'board')

const dishes = { title: 'Dishes', points: 10 }

/** Adds Dom, Sam and one chore. */
async function setUp() {
  await change('POST', 'people', { name: 'Dom' })
  const { people } = await change('POST', 'people', { name: 'Sam' })
  const { chores } = await change('POST', 'chores', dishes)
  return { dom: people[0].id, sam: people[1].id, id: chores[0].id }
}

it('refuses requests without a valid token', async () => {
  expect((await makeRequest('GET', 'board', { token: '' })).status).toBe(401)
  const [header, payload, signature] = token.split('.')
  const later = btoa(JSON.stringify({ exp: 9_999_999_999 })).replace(/=+$/, '')
  expect((await makeRequest('GET', 'board', { token: `${header}.${later}.${signature}` })).status).toBe(401)
  const none = btoa(JSON.stringify({ alg: 'none', typ: 'JWT' })).replace(/=+$/, '')
  expect((await makeRequest('GET', 'board', { token: `${none}.${payload}.` })).status).toBe(401)
})

it('ends sessions when the password or the secret changes', async () => {
  for (const changed of [{ HOUSE_PASSWORD: 'new' }, { JWT_SECRET: 'new' }]) {
    expect((await makeRequest('GET', 'board', { env: { ...env, ...changed } })).status).toBe(401)
  }
})

it('blocks an address after ten wrong passwords', async () => {
  const guess = (password: string) => makeRequest('POST', 'login', { body: { password } })
  for (let i = 0; i < 10; i++) expect((await guess('wrong')).status).toBe(401)
  expect((await guess('test-house')).status).toBe(429)
})

it('scores a chore with the days it waited and takes it off the board', async () => {
  const { dom, id } = await setUp()
  setDay(THURSDAY)
  await change('PUT', `chores/${id}/claim`, { personId: dom })
  const board = await change('POST', `chores/${id}/finish`)
  expect(board.done).toMatchObject([{ title: 'Dishes', personId: dom, points: 16, doneDate: THURSDAY }])
  expect(board.chores).toEqual([])
})

it('lets only the first person claim a chore', async () => {
  const { dom, sam, id } = await setUp()
  await change('PUT', `chores/${id}/claim`, { personId: dom })
  expect((await makeRequest('PUT', `chores/${id}/claim`, { body: { personId: sam } })).status).toBe(409)
  expect((await loadBoard()).chores[0].claimedBy).toBe(dom)
})

it('does not let anyone claim a chore before it is due, or as someone unknown', async () => {
  const { dom, id } = await setUp()
  await env.DB.prepare('UPDATE chores SET due_date = ? WHERE id = ?').bind(TUESDAY, id).run()
  expect((await makeRequest('PUT', `chores/${id}/claim`, { body: { personId: dom } })).status).toBe(409)
  setDay(TUESDAY)
  expect((await makeRequest('PUT', `chores/${id}/claim`, { body: { personId: 99 } })).status).toBe(409)
})

it('scores once when a chore is finished twice at the same time', async () => {
  const { dom, id } = await setUp()
  await change('PUT', `chores/${id}/claim`, { personId: dom })
  const answers = await Promise.all([1, 2].map(() => makeRequest('POST', `chores/${id}/finish`)))
  expect(answers.map(({ status }) => status).sort()).toEqual([200, 409])
  expect((await loadBoard()).done).toHaveLength(1)
})

it('counts the days in a row with a finished chore, until a day is missed', async () => {
  const { dom } = await setUp()
  const finishOne = async (title: string) => {
    const { chores } = await change('POST', 'chores', { title, points: 5 })
    const { id } = chores.find((chore) => chore.title === title)!
    await change('PUT', `chores/${id}/claim`, { personId: dom })
    return change('POST', `chores/${id}/finish`)
  }
  const streaks = ({ people }: Board) => people.map(({ streak }) => streak)
  expect(streaks(await loadBoard())).toEqual([0, 0])
  setDay('2027-01-09')
  expect(streaks(await finishOne('Mop'))).toEqual([1, 0])
  expect(streaks(await finishOne('Dust'))).toEqual([1, 0])
  setDay('2027-01-10')
  await finishOne('Trash')
  setDay(NEXT_MONDAY)
  expect(streaks(await loadBoard())).toEqual([2, 0])
  const board = await finishOne('Bins')
  expect(streaks(board)).toEqual([3, 0])
  expect(streaks(await change('DELETE', `completions/${board.done[0].id}`))).toEqual([2, 0])
  setDay('2027-01-12')
  expect(streaks(await loadBoard())).toEqual([0, 0])
})

it('gives a chore back with its old due date when it is undone', async () => {
  const { dom, id } = await setUp()
  setDay(TUESDAY)
  await change('PUT', `chores/${id}/claim`, { personId: dom })
  const finished = await change('POST', `chores/${id}/finish`)
  expect(finished.chores).toEqual([])
  const undone = await change('DELETE', `completions/${finished.done[0].id}`)
  expect(undone.done).toEqual([])
  expect(undone.chores).toMatchObject([{ id, dueDate: MONDAY, claimedBy: dom, claimedDate: TUESDAY }])
})

it('only takes the points back when someone has claimed the chore again', async () => {
  const { dom, sam, id } = await setUp()
  await change('PUT', `chores/${id}/claim`, { personId: dom })
  const { done } = await change('POST', `chores/${id}/finish`)
  setDay(TUESDAY)
  // Chores that repeated before repeats were removed can be back on the board already.
  await env.DB.prepare('UPDATE chores SET due_date = ? WHERE id = ?').bind(TUESDAY, id).run()
  await change('PUT', `chores/${id}/claim`, { personId: sam })
  const undone = await change('DELETE', `completions/${done[0].id}`)
  expect(undone.done).toEqual([])
  expect(undone.chores).toMatchObject([{ claimedBy: sam, dueDate: TUESDAY }])
})

it('starts a new week on Monday and keeps last week’s scores and goal', async () => {
  const { dom, id } = await setUp()
  await change('PUT', 'goal', { name: 'Pizza', points: 10 })
  await change('PUT', `chores/${id}/claim`, { personId: dom })
  const { done } = await change('POST', `chores/${id}/finish`)
  setDay(NEXT_MONDAY)
  const board = await change('PUT', 'goal', { name: 'Sushi', points: 500 })
  expect(board.done).toEqual([])
  expect(board.goal).toEqual({ name: 'Sushi', points: 500 })
  expect(board.lastWeek).toEqual({
    weekStart: MONDAY,
    goal: { name: 'Pizza', points: 10 },
    scores: [{ name: 'Dom', points: 10, chores: 1 }],
  })
  expect((await makeRequest('DELETE', `completions/${done[0].id}`)).status).toBe(409)
})

it('keeps the points of a chore that is deleted', async () => {
  const { dom, id } = await setUp()
  await change('PUT', `chores/${id}/claim`, { personId: dom })
  await change('POST', `chores/${id}/finish`)
  const board = await change('DELETE', `chores/${id}`)
  expect(board.chores).toEqual([])
  expect(board.done).toHaveLength(1)
})

it('frees the chores of someone who leaves, and lets them come back', async () => {
  const { sam, id } = await setUp()
  await change('PUT', `chores/${id}/claim`, { personId: sam })
  const left = await change('DELETE', `people/${sam}`)
  expect(left.people.map(({ name }) => name)).toEqual(['Dom'])
  expect(left.chores[0].claimedBy).toBeNull()
  expect((await change('POST', 'people', { name: 'sam' })).people).toMatchObject([{ name: 'Dom' }, { id: sam, name: 'Sam' }])
})

it('has room for six people', async () => {
  for (const name of ['A', 'B', 'C', 'D', 'E', 'F']) await change('POST', 'people', { name })
  expect((await makeRequest('POST', 'people', { body: { name: 'G' } })).status).toBe(409)
})

it('shares ideas with the house until someone deletes them', async () => {
  const { dom, sam } = await setUp()
  await makeRequest('POST', 'ideas', { body: { personId: dom, text: ' Dark mode\nplease ' } })
  const sent = await makeRequest('POST', 'ideas', { body: { personId: sam, text: 'Photos' } })
  const list = await sent.json<Idea[]>()
  expect(list).toMatchObject([
    { name: 'Sam', text: 'Photos', sentDate: MONDAY },
    { name: 'Dom', text: 'Dark mode\nplease', sentDate: MONDAY },
  ])
  await change('DELETE', `people/${sam}`)
  expect(await (await makeRequest('GET', 'ideas')).json()).toEqual(list)
  const left = await makeRequest('DELETE', `ideas/${list[0].id}`)
  expect(await left.json()).toEqual([list[1]])
})

it('refuses an idea that is empty, too long, from someone unknown, or without the password', async () => {
  const { dom } = await setUp()
  const send = async (body: object, options = {}) => (await makeRequest('POST', 'ideas', { body, ...options })).status
  expect(await send({ personId: dom, text: ' ' })).toBe(400)
  expect(await send({ personId: dom, text: 'x'.repeat(1001) })).toBe(400)
  expect(await send({ personId: 99, text: 'Photos' })).toBe(409)
  expect(await send({ personId: dom, text: 'Photos' }, { token: '' })).toBe(401)
})

it('keeps the points a chore gained when it is edited', async () => {
  const { id } = await setUp()
  setDay(TUESDAY)
  const { chores } = await change('PUT', `chores/${id}`, { title: 'All dishes', points: 20 })
  expect(chores).toMatchObject([{ title: 'All dishes', points: 20, dueDate: MONDAY }])
})

it('pins chores in an order and unpins the rest', async () => {
  const { id } = await setUp()
  const { chores } = await change('POST', 'chores', { title: 'Mop', points: 20 })
  const mop = chores.find(({ title }) => title === 'Mop')!.id
  const positions = (board: Board) => Object.fromEntries(board.chores.map((c) => [c.title, c.position]))
  expect(positions(await change('PUT', 'chores/pinned', { ids: [id, mop, 'deleted'] }))).toEqual({ Dishes: 0, Mop: 1 })
  expect(positions(await change('PUT', 'chores/pinned', { ids: [] }))).toEqual({ Dishes: null, Mop: null })
  expect((await makeRequest('PUT', 'chores/pinned', { body: { ids: 'x' } })).status).toBe(400)
})

it('keeps two houses apart', async () => {
  const { id } = await setUp()
  const other = await logIn('test-house-2')
  const ask = (method: string, path: string, body?: unknown) => makeRequest(method, path, { token: other, body })
  const empty = await (await ask('GET', 'board')).json<Board>()
  expect([empty.people, empty.chores, empty.labels]).toEqual([[], [], []])
  expect(empty.features).toEqual({ labels: false, streaks: false })
  expect((await ask('PUT', `chores/${id}`, { title: 'Mine', points: 5 })).status).toBe(404)
  await ask('DELETE', `chores/${id}`)
  await ask('PUT', 'goal', { name: 'Sushi', points: 500 })
  const { people } = await (await ask('POST', 'people', { name: 'Dom' })).json<Board>()
  await ask('POST', 'ideas', { personId: people[0].id, text: 'Photos' })
  const mine = await loadBoard()
  expect(mine.chores).toMatchObject([{ id, title: 'Dishes' }])
  expect(mine.goal.name).toBe('Takeout night')
  expect(mine.people).toHaveLength(2)
  expect(mine.features).toEqual({ labels: true, streaks: true })
  expect(await (await makeRequest('GET', 'ideas')).json()).toEqual([])
})

it('does not let a session name another house, or outlive its own password', async () => {
  const other = await logIn('test-house-2')
  const [header, , signature] = token.split('.')
  const payload = btoa(JSON.stringify({ exp: 9_999_999_999, house: '2' })).replace(/=+$/, '')
  expect((await makeRequest('GET', 'board', { token: `${header}.${payload}.${signature}` })).status).toBe(401)
  const unknown = await sign({ exp: 9_999_999_999, house: '3' }, 'test-secret.test-house')
  expect((await makeRequest('GET', 'board', { token: unknown })).status).toBe(401)
  const changed = { env: { ...env, HOUSE_PASSWORD_2: 'new' } }
  expect((await makeRequest('GET', 'board', { ...changed, token: other })).status).toBe(401)
  expect((await makeRequest('GET', 'board', changed)).status).toBe(200)
})

it('keeps sessions from before there was a second house', async () => {
  await setUp()
  const old = await sign({ exp: 9_999_999_999 }, 'test-secret.test-house')
  const board = await (await makeRequest('GET', 'board', { token: old })).json<Board>()
  expect(board.people).toHaveLength(2)
  const forged = await sign({ exp: 9_999_999_999 }, 'test-secret.test-house-2')
  expect((await makeRequest('GET', 'board', { token: forged })).status).toBe(401)
})

it('closes a house without a password', async () => {
  const closed = { ...env, HOUSE_PASSWORD_2: '' }
  expect((await makeRequest('POST', 'login', { body: { password: '' }, env: closed })).status).toBe(401)
  const forged = await sign({ exp: 9_999_999_999, house: '2' }, 'test-secret.')
  expect((await makeRequest('GET', 'board', { token: forged, env: closed })).status).toBe(401)
})

async function openLive(protocols: string) {
  const request = new Request<unknown, IncomingRequestCfProperties>('https://api.test/api/live', {
    headers: { Upgrade: 'websocket', 'Sec-WebSocket-Protocol': protocols },
  })
  return worker.fetch(request, env, createExecutionContext())
}

it('tells open boards about a change, and not about a failed one', async () => {
  const response = await openLive(`${LIVE_PROTOCOL}, ${token}`)
  expect(response.status).toBe(101)
  expect(response.headers.get('Sec-WebSocket-Protocol')).toBe(LIVE_PROTOCOL)
  const socket = response.webSocket!
  const messages: unknown[] = []
  socket.addEventListener('message', ({ data }) => messages.push(data))
  socket.accept()
  await makeRequest('POST', 'chores', { body: { title: '' } })
  await makeRequest('POST', 'people', { token: await logIn('test-house-2'), body: { name: 'Lee' } })
  await loadBoard()
  await change('POST', 'people', { name: 'Dom' })
  await vi.waitFor(() => expect(messages).toEqual(['changed']))
  socket.close()
})

it('refuses live updates without a valid token', async () => {
  expect((await openLive(LIVE_PROTOCOL)).status).toBe(401)
  expect((await openLive(`${LIVE_PROTOCOL}, wrong`)).status).toBe(401)
  expect((await makeRequest('GET', 'live')).status).toBe(426)
})

it('suggests a past chore with its own points, until it is skipped or added', async () => {
  const { dom, id } = await setUp()
  setDay(THURSDAY)
  await change('PUT', `chores/${id}/claim`, { personId: dom })
  expect((await change('POST', `chores/${id}/finish`)).suggestions).toEqual([])
  setDay(NEXT_MONDAY)
  const { suggestions } = await loadBoard()
  expect(suggestions).toEqual([{ title: 'Dishes', points: 10, label: null, lastDone: THURSDAY, everyDays: null }])
  expect((await change('POST', 'chores', { title: 'dishes', points: 10 })).suggestions).toEqual([])
  const { chores } = await loadBoard()
  expect((await change('DELETE', `chores/${chores[0].id}`)).suggestions).toHaveLength(1)
  expect((await change('POST', 'suggestions/skip', { title: 'Dishes' })).suggestions).toEqual([])
})

it('keeps a label from the chore to the suggestion, and offers it again', async () => {
  const { dom, id } = await setUp()
  expect((await loadBoard()).chores[0].label).toBeNull()
  const labeled = await change('PUT', `chores/${id}`, { ...dishes, label: ' Kitchen ' })
  expect(labeled.chores[0].label).toBe('Kitchen')
  await change('PUT', `chores/${id}/claim`, { personId: dom })
  const finished = await change('POST', `chores/${id}/finish`)
  expect(finished.done[0].label).toBe('Kitchen')
  expect(finished.labels).toEqual(['Kitchen'])
  setDay(NEXT_MONDAY)
  expect((await loadBoard()).suggestions[0].label).toBe('Kitchen')
})

it('offers the most used label first, and one spelling of each', async () => {
  for (const label of ['Yard', 'Kitchen', 'kitchen']) await change('POST', 'chores', { ...dishes, label })
  const { labels } = await loadBoard()
  expect(labels.map((label) => label.toLowerCase())).toEqual(['kitchen', 'yard'])
  expect((await change('POST', 'chores', { ...dishes, label: '  ' })).chores.some(({ label }) => label === null)).toBe(true)
  const tooLong = await makeRequest('POST', 'chores', { body: { ...dishes, label: 'x'.repeat(17) } })
  expect(tooLong.status).toBe(400)
})
