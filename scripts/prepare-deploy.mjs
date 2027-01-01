// Finds or creates each house's D1 database, then writes the files `wrangler deploy` needs.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const DATABASES = ['doms-chores', 'doms-chores-2']
const PASSWORDS = ['HOUSE_PASSWORD', 'HOUSE_PASSWORD_2']
const WORKER_SECRETS = [...PASSWORDS, 'JWT_SECRET']
const REQUIRED = ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', ...WORKER_SECRETS]

function fail(message) {
  console.error(`::error::${message}`)
  process.exit(1)
}

const wrangler = (...args) =>
  execFileSync('npx', ['wrangler', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })

const listDatabases = () => JSON.parse(wrangler('d1', 'list', '--json'))

const missing = REQUIRED.filter((name) => !process.env[name])
if (missing.length) fail(`Add these repository secrets, then run this again: ${missing.join(', ')}`)
if (process.env.JWT_SECRET.length < 32) fail('JWT_SECRET must be at least 32 random characters.')
if (new Set(PASSWORDS.map((name) => process.env[name])).size < PASSWORDS.length) {
  fail('Two houses have the same password. The password decides which house someone enters.')
}

const existing = new Set(listDatabases().map(({ name }) => name))
for (const name of DATABASES) if (!existing.has(name)) wrangler('d1', 'create', name)

let config = readFileSync('wrangler.jsonc', 'utf8')
for (const { name, uuid } of listDatabases()) {
  config = config.replace(`"database_id": "${name}"`, `"database_id": "${uuid}"`)
}
if (DATABASES.some((name) => config.includes(`"database_id": "${name}"`))) fail('A database has no id.')
writeFileSync('wrangler.deploy.jsonc', config)
writeFileSync(
  'worker-secrets.json',
  JSON.stringify(Object.fromEntries(WORKER_SECRETS.map((name) => [name, process.env[name]]))),
  { mode: 0o600 },
)
