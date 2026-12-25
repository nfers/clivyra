import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'

/** O Prisma 7 conecta por driver adapter; o schema da URL (`?schema=`) precisa ser repassado a ele. */
export function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL
  const schema = connectionString ? new URL(connectionString).searchParams.get('schema') : null
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }, schema ? { schema } : undefined),
  })
}
