import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import { sign, verify } from 'hono/jwt'

export interface AppEnv {
  Bindings: Env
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

// The password is part of the secret, so changing it ends every session that used it.
const secretFor = (env: Env) => `${env.JWT_SECRET}.${env.HOUSE_PASSWORD}`

export const isPassword = async (env: Env, password: string) =>
  env.HOUSE_PASSWORD !== '' && (await sameText(password, env.HOUSE_PASSWORD))

export const createToken = (env: Env) =>
  sign({ exp: Math.floor(Date.now() / 1000) + SESSION_DAYS * 86_400 }, secretFor(env), ALGORITHM)

export const isToken = async (env: Env, token: string) =>
  (await verify(token, secretFor(env), ALGORITHM).catch(() => null)) !== null

export const signedIn = createMiddleware<AppEnv>(async (c, next) => {
  const token = c.req.header('Authorization')?.replace(/^Bearer /, '') ?? ''
  if (!(await isToken(c.env, token))) throw new HTTPException(401, { message: 'Enter the password again.' })
  await next()
})
