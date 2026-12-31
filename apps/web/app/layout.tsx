import type { Metadata, Viewport } from 'next'
import { ServiceWorkerRegistration } from './service-worker-registration'
import './styles.css'

export const metadata: Metadata = {
  title: 'Clivyra',
  description: 'Gestão segura para clínicas e studios.',
}

export const viewport: Viewport = {
  themeColor: '#14532d',
}

// Fixado no build da imagem da demonstração (infra/render/Dockerfile).
const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true'

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        {isDemo ? (
          <p className="demo-banner" role="note">
            Demonstração com dados fictícios. Não cadastre dados de pessoas reais.
          </p>
        ) : null}
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  )
}
