/**
 * Sobe a demonstração em um único container: migrations, dados fictícios, API e web.
 * A API escuta só dentro do container; o Render expõe apenas a web, em $PORT.
 */
/* global console, fetch, process */
import { spawn } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import pg from 'pg'

const API_PORT = '3001'
const API_URL = `http://127.0.0.1:${API_PORT}`
const WEB_PORT = process.env.PORT ?? '10000'

if (!process.env.DATABASE_URL) {
  console.error('[start] DATABASE_URL não está definida')
  process.exit(1)
}

// O Render informa a URL pública do serviço em RENDER_EXTERNAL_URL.
const WEB_ORIGIN = process.env.WEB_ORIGIN ?? process.env.RENDER_EXTERNAL_URL ?? `http://localhost:${WEB_PORT}`

const children = new Set()
let stopping = false

function start(args, env) {
  const child = spawn(process.execPath, args, { stdio: 'inherit', env })
  children.add(child)
  child.once('exit', () => children.delete(child))
  return child
}

function run(args) {
  return new Promise((resolve, reject) => {
    const child = start(args, process.env)
    child.once('error', reject)
    child.once('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${args[0]} terminou com código ${code}`)),
    )
  })
}

function stop(code) {
  if (stopping) return
  stopping = true
  process.exitCode = code
  for (const child of children) child.kill('SIGTERM')
}

/** Mantém o serviço no ar; se um dos dois cair, encerra tudo para o Render reiniciar. */
function serve(name, args, env) {
  start(args, env).once('exit', (code) => {
    if (!stopping) console.error(`[start] ${name} parou (código ${code})`)
    stop(code || 1)
  })
}

/** Abrir a CLI do Prisma é lento com 0,1 CPU, então ela só roda quando há migration pendente. */
async function hasPendingMigrations() {
  const expected = readdirSync('prisma/migrations', { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  try {
    const { rows } = await client.query(
      'SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL',
    )
    const applied = new Set(rows.map((row) => row.migration_name))
    return expected.some((name) => !applied.has(name))
  } catch (error) {
    if (error.code === '42P01') return true // tabela ainda não existe: banco novo
    throw error
  } finally {
    await client.end()
  }
}

async function waitForApi() {
  while (!stopping) {
    try {
      if ((await fetch(`${API_URL}/health`)).ok) return
    } catch {
      // ainda subindo
    }
    await sleep(500)
  }
}

process.on('SIGTERM', () => stop(0))
process.on('SIGINT', () => stop(0))

try {
  if (await hasPendingMigrations()) {
    await run(['node_modules/prisma/build/index.js', 'migrate', 'deploy'])
  }
  await run(['apps/api/dist/demo/seed-demo.js'])

  if (!stopping) serve('API', ['apps/api/dist/main.js'], { ...process.env, API_PORT, WEB_ORIGIN })
  await waitForApi()

  // A web recebe só o que usa, sem o banco nem os segredos da API.
  if (!stopping) {
    serve('web', ['web/apps/web/server.js'], {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      HOSTNAME: '0.0.0.0',
      PORT: WEB_PORT,
      API_BASE_URL: API_URL,
      WEB_ORIGIN,
      AUTH_COOKIE_SECURE: process.env.AUTH_COOKIE_SECURE ?? 'true',
    })
  }
} catch (error) {
  if (!stopping) console.error('[start]', error instanceof Error ? error.message : error)
  stop(1)
}
