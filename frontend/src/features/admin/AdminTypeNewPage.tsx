import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader, Button, Input } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { toast } from '@/store/useToastStore'
import { api } from '@/lib/api'
import { mongoId } from '@/lib/formatters'

type Step = 1 | 2 | 3

export function AdminTypeNewPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>(1)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [declAmount, setDeclAmount] = useState(150)
  const [bilanAmount, setBilanAmount] = useState(1200)
  const [submitting, setSubmitting] = useState(false)

  const handleCreate = async (): Promise<void> => {
    if (!name.trim()) {
      toast('error', 'Le nom est requis.')
      return
    }
    setSubmitting(true)
    try {
      const res = await api.post<{ _id: string }>('/company-types', {
        name: name.trim(),
        description: description.trim() || undefined,
        declarationAmount: declAmount,
        balanceAmount: bilanAmount,
      })
      if (res.success && res.data) {
        toast('success', 'Type créé')
        navigate(`/admin/types/${mongoId(res.data._id)}`)
      }
    } catch {
      toast('error', 'Création impossible')
    } finally {
      setSubmitting(false)
    }
  }

  const breadcrumbs = [
    { label: 'Admin', href: '/admin/types' },
    { label: 'Types' },
    { label: 'Nouveau' },
  ]

  return (
    <>
      <PageHeader title="Créer un type de société" description="Assistant" breadcrumbs={breadcrumbs} />
      <Card>
        <CardContent className="space-y-6 p-6">
          {step === 1 ? (
            <>
              <h3 className="font-semibold text-content-primary">Informations du type</h3>
              <div>
                <label htmlFor="ct-name" className="block text-sm font-medium text-content-primary">
                  Nom
                </label>
                <Input id="ct-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="ex: SARL" className="mt-1" />
              </div>
              <div>
                <label htmlFor="ct-desc" className="block text-sm font-medium text-content-primary">
                  Description
                </label>
                <Input id="ct-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className="mt-1" />
              </div>
              <Button type="button" onClick={() => setStep(2)}>
                Suivant
              </Button>
            </>
          ) : null}
          {step === 2 ? (
            <>
              <h3 className="font-semibold text-content-primary">Tarification par défaut</h3>
              <p className="text-sm text-content-muted">Montants utilisés pour les échéances générées.</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ct-decl" className="block text-sm font-medium text-content-primary">
                    Déclaration (TND)
                  </label>
                  <Input
                    id="ct-decl"
                    type="number"
                    value={declAmount}
                    onChange={(e) => setDeclAmount(Number(e.target.value))}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label htmlFor="ct-bal" className="block text-sm font-medium text-content-primary">
                    Bilan (TND)
                  </label>
                  <Input
                    id="ct-bal"
                    type="number"
                    value={bilanAmount}
                    onChange={(e) => setBilanAmount(Number(e.target.value))}
                    className="mt-1"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setStep(1)}>
                  Retour
                </Button>
                <Button type="button" onClick={() => setStep(3)}>
                  Suivant
                </Button>
              </div>
            </>
          ) : null}
          {step === 3 ? (
            <>
              <h3 className="font-semibold text-content-primary">Récapitulatif</h3>
              <p className="text-sm text-content-primary">
                <strong>{name}</strong> — {description}
              </p>
              <p className="text-sm text-content-muted">
                Déclaration : {declAmount} TND — Bilan : {bilanAmount} TND
              </p>
              <div className="mt-4 flex gap-2">
                <Button type="button" variant="outline" onClick={() => setStep(2)} disabled={submitting}>
                  Retour
                </Button>
                <Button type="button" onClick={() => void handleCreate()} disabled={submitting}>
                  {submitting ? 'Création…' : 'Confirmer et créer'}
                </Button>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>
    </>
  )
}
