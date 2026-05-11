import { Mail } from 'lucide-react'
import { PageHeader, EmptyState } from '@/components/ui'

export function EmailPage() {
  return (
    <>
      <PageHeader title="Messagerie" description="Boîte mail" breadcrumbs={[{ label: 'Email' }]} />
      <EmptyState
        icon={Mail}
        title="Intégration à venir"
        description="La messagerie sera connectée à votre fournisseur dans une prochaine version."
      />
    </>
  )
}
