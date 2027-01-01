import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import { decode, sign, verify } from 'hono/jwt'
import { listHouses, type House } from './houses'

export interface AppEnv {
  Bindings: Env
  Variables: { house: House }
}

const SESSION_DAYS = 180
const ALGORITHM = 'HS256'
const encoder = new TextEncoder()

async function sameText(a: string, b: string) {
  const [hashA, hashB] = await Promise.all(
    [a, b].map((text) => crypto.subtle.digest('SHA-256', encoder.encode(text))),
  )
  return crypto.subtle.timingSafeEqual(hashA, hashB)
}

// The password is part of the secret, so changing it ends every session of that house.
const secretFor = (env: Env, house: House) => `${env.JWT_SECRET}.${house.password}`

/** The password decides which house someone enters. */
export async function houseWithPassword(env: Env, password: string) {
  const houses = listHouses(env)
  const matches = await Promise.all(
    houses.map(async (house) => Boolean(house.password) && (await sameText(password, house.password))),
  )
  return houses.find((_, i) => matches[i])
}

export const createToken = (env: Env, house: House) =>
  sign(
    { exp: Math.floor(Date.now() / 1000) + SESSION_DAYS * 86_400, house: house.id },
    secretFor(env, house),
    ALGORITHM,
  )

function claimedHouse(token: string) {
  try {
    // Sessions from before there was a second house do not name one.
    return decode(token).payload.house ?? '1'
  } catch {
    return null
  }
}

export async function houseWithToken(env: Env, token: string) {
  const id = claimedHouse(token)
  const house = listHouses(env).find((house) => house.id === id)
  if (!house?.password) return undefined
  // The token only claims a house until this passes.
  return (await verify(token, secretFor(env, house), ALGORITHM).catch(() => null)) ? house : undefined
}

export const signedIn = createMiddleware<AppEnv>(async (c, next) => {
  const token = c.req.header('Authorization')?.replace(/^Bearer /, '') ?? ''
  const house = await houseWithToken(c.env, token)
  if (!house) throw new HTTPException(401, { message: 'Enter the password again.' })
  c.set('house', house)
  await next()
})
