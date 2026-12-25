import { existsSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { defineConfig } from 'prisma/config'

// O Prisma 7 não carrega mais o .env sozinho. Variáveis já exportadas têm prioridade.
const envFile = resolve(__dirname, '.env')
if (existsSync(envFile)) {
  process.loadEnvFile(envFile)
}

// O Prisma não interpreta aspas no comando de seed; o caminho relativo evita espaços do caminho absoluto.
const fromCwd = (file: string) => relative(process.cwd(), resolve(__dirname, file))

export default defineConfig({
  schema: resolve(__dirname, 'prisma/schema.prisma'),
  migrations: {
    path: resolve(__dirname, 'prisma/migrations'),
    seed: `ts-node --transpile-only -P ${fromCwd('apps/api/tsconfig.json')} ${fromCwd('prisma/seed.ts')}`,
  },
  // `prisma generate` não precisa de banco, então a URL pode faltar aqui.
  datasource: { url: process.env.DATABASE_URL ?? '' },
})
