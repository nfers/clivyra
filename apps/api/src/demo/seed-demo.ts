/**
 * Dados da demonstração pública (Render + Neon). Tudo aqui é fictício.
 * Roda como processo separado, antes da API, e nunca é importado pelo app.
 */
import { createHash, createHmac } from 'node:crypto'
import type { CouncilType, MembershipRole, PrismaClient } from '@prisma/client'
import { PasswordHasherService } from '../auth/password-hasher.service'
import { isPasswordStrong } from '../auth/password-policy'
import { createPrismaClient } from '../prisma/prisma-client.factory'

/** Aumente ao mudar os dados abaixo, para a demonstração já publicada recebê-los. */
const SEED_VERSION = '1'
const MARKER_KEY = 'demo.seed'

const STUDIO = {
  slug: 'studio-aurora-demo',
  name: 'Studio Aurora (demonstração)',
}

const PEOPLE: Array<{ email: string; name: string; role: MembershipRole }> = [
  { email: 'dona@studioaurora.example', name: 'Helena Prado', role: 'OWNER' },
  { email: 'profissional@studioaurora.example', name: 'Marina Lopes', role: 'PROFESSIONAL' },
  { email: 'recepcao@studioaurora.example', name: 'Caio Nunes', role: 'RECEPTION' },
]

const SERVICES = [
  { name: 'Avaliação inicial', durationMinutes: 60, category: 'avaliacao' },
  { name: 'Pilates individual', durationMinutes: 50, category: 'pilates' },
  { name: 'Pilates em dupla', durationMinutes: 50, category: 'pilates' },
  { name: 'Fisioterapia ortopédica', durationMinutes: 50, category: 'fisioterapia' },
  { name: 'RPG', durationMinutes: 45, category: 'fisioterapia' },
]

const ROOMS = [
  { name: 'Sala Aparelhos', capacity: 4 },
  { name: 'Sala Solo', capacity: 6 },
  { name: 'Consultório', capacity: 1 },
]

const PROFESSIONALS: Array<{
  id: string
  email: string | null
  name: string
  councilType: CouncilType
  councilNumber: string
  specialties: string[]
  color: string
  services: string[]
}> = [
  {
    id: 'demo-prof-marina',
    email: 'profissional@studioaurora.example',
    name: 'Marina Lopes',
    councilType: 'CREFITO',
    councilNumber: '000001F',
    specialties: ['Pilates clínico', 'Ortopedia'],
    color: '#14532d',
    services: ['Avaliação inicial', 'Pilates individual', 'Pilates em dupla', 'Fisioterapia ortopédica'],
  },
  {
    id: 'demo-prof-rafael',
    email: null,
    name: 'Rafael Teles',
    councilType: 'CREFITO',
    councilNumber: '000002F',
    specialties: ['RPG', 'Esportiva'],
    color: '#1d4ed8',
    services: ['Avaliação inicial', 'Fisioterapia ortopédica', 'RPG'],
  },
  {
    id: 'demo-prof-bianca',
    email: null,
    name: 'Bianca Moura',
    councilType: 'CREF',
    councilNumber: '000003G',
    specialties: ['Pilates clínico', 'Geriatria'],
    color: '#b45309',
    services: ['Pilates individual', 'Pilates em dupla'],
  },
]

const TERM_CONTENT =
  '# Política de Privacidade\n\nTexto de exemplo da demonstração, sem valor jurídico.\n\nEste studio é fictício. Não cadastre dados de pessoas reais neste ambiente.'

function readPassword(): string {
  const password = process.env.DEMO_PASSWORD ?? ''
  if (!isPasswordStrong(password)) {
    throw new Error(
      'DEMO_PASSWORD precisa ter de 12 a 128 caracteres e misturar pelo menos três tipos: minúscula, maiúscula, número e símbolo',
    )
  }
  return password
}

/** Muda quando mudam os dados ou a senha. A pimenta impede testar senhas a partir do valor salvo. */
function markerFor(password: string, pepper: string): string {
  return `${SEED_VERSION}:${createHmac('sha256', pepper).update(password).digest('hex')}`
}

async function seedPeople(prisma: PrismaClient, tenantId: string, passwordHash: string) {
  const memberships = new Map<string, { id: string; userId: string }>()
  for (const { email, name, role } of PEOPLE) {
    const login = { name, passwordHash, isActive: true, failedLoginCount: 0, lockedUntil: null }
    const user = await prisma.user.upsert({
      where: { email },
      create: { email, ...login },
      update: login,
    })
    const membership = await prisma.membership.upsert({
      where: { tenantId_userId: { tenantId, userId: user.id } },
      create: { tenantId, userId: user.id, role },
      update: { role, isActive: true },
    })
    memberships.set(email, { id: membership.id, userId: user.id })
  }
  return memberships
}

async function seedStudio(prisma: PrismaClient, passwordHash: string): Promise<void> {
  const { slug, name } = STUDIO
  const tenant = await prisma.tenant.upsert({
    where: { slug },
    create: { slug, name },
    update: { name, isActive: true },
  })
  const tenantId = tenant.id
  const memberships = await seedPeople(prisma, tenantId, passwordHash)

  const settings = {
    displayName: name,
    legalName: 'Studio Aurora Demonstração LTDA',
    email: 'contato@studioaurora.example',
    phone: '11900000000',
    city: 'São Paulo',
    state: 'SP',
    timezone: 'America/Sao_Paulo',
    onboardingCompletedAt: new Date(),
  }
  await prisma.tenantSettings.upsert({
    where: { tenantId },
    create: { tenantId, ...settings },
    update: settings,
  })

  const serviceIds = new Map<string, string>()
  for (const service of SERVICES) {
    const row = await prisma.service.upsert({
      where: { tenantId_name: { tenantId, name: service.name } },
      create: { tenantId, ...service },
      update: { ...service, isActive: true },
    })
    serviceIds.set(service.name, row.id)
  }

  for (const room of ROOMS) {
    await prisma.room.upsert({
      where: { tenantId_name: { tenantId, name: room.name } },
      create: { tenantId, ...room },
      update: { capacity: room.capacity, isActive: true },
    })
  }

  for (const { id, email, name: fullName, services, ...profile } of PROFESSIONALS) {
    const data = {
      ...profile,
      displayName: fullName,
      fullName,
      councilState: 'SP',
      status: 'ACTIVE' as const,
      membershipId: email ? (memberships.get(email)?.id ?? null) : null,
    }
    await prisma.professional.upsert({
      where: { id },
      create: { id, tenantId, ...data },
      update: data,
    })
    await prisma.professionalService.createMany({
      data: services.map((service) => ({
        tenantId,
        professionalId: id,
        serviceId: serviceIds.get(service)!,
      })),
      skipDuplicates: true,
    })
  }

  if ((await prisma.workingHours.count({ where: { tenantId, professionalId: null } })) === 0) {
    await prisma.workingHours.createMany({
      data: [1, 2, 3, 4, 5].map((weekday) => ({ tenantId, weekday, startTime: '07:00', endTime: '20:00' })),
    })
  }

  if ((await prisma.consentTerm.count({ where: { tenantId, type: 'PRIVACY_POLICY' } })) === 0) {
    await prisma.consentTerm.create({
      data: {
        tenantId,
        type: 'PRIVACY_POLICY',
        version: 1,
        title: 'Política de Privacidade (exemplo)',
        content: TERM_CONTENT,
        contentHash: createHash('sha256').update(TERM_CONTENT, 'utf8').digest('hex'),
        purposes: ['operacao', 'comunicacao'],
        status: 'PUBLISHED',
        publishedAt: new Date(),
        createdByUserId: memberships.get('dona@studioaurora.example')!.userId,
      },
    })
  }
}

async function main(): Promise<void> {
  // Trava contra rodar por engano em um banco que não seja o da demonstração.
  if (process.env.DEMO_MODE !== 'true') {
    throw new Error('Os dados fictícios só podem ser criados com DEMO_MODE=true')
  }
  const password = readPassword()
  const hasher = new PasswordHasherService()
  const marker = markerFor(password, process.env.AUTH_PASSWORD_PEPPER ?? '')

  const prisma = createPrismaClient()
  try {
    const saved = await prisma.systemMetadata.findUnique({ where: { key: MARKER_KEY } })
    if (saved?.value === marker) {
      process.stdout.write('[demo] dados fictícios já estão em dia\n')
      return
    }
    await seedStudio(prisma, await hasher.hash(password))
    await prisma.systemMetadata.upsert({
      where: { key: MARKER_KEY },
      create: { key: MARKER_KEY, value: marker },
      update: { value: marker },
    })
    process.stdout.write('[demo] dados fictícios criados\n')
  } finally {
    await prisma.$disconnect()
  }
}

void main().catch((error: unknown) => {
  process.stderr.write(`[demo] ${error instanceof Error ? error.message : 'falha ao criar os dados fictícios'}\n`)
  process.exitCode = 1
})
