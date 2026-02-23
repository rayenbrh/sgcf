import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader, Button, Input } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { toast } from '@/store/useToastStore'

type Step = 1 | 2 | 3

export function AdminTypeNewPage() {
  const navigate = useNavigate()
  const addCompanyType = useAppStore((s) => s.addCompanyType)
  const [step, setStep] = useState<Step>(1)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [declDay, setDeclDay] = useState(15)
  const [bilanMonth, setBilanMonth] = useState(6)
  const [bilanDay, setBilanDay] = useState(30)
  const [declAmount, setDeclAmount] = useState(150)
  const [bilanAmount, setBilanAmount] = useState(1200)

  const handleCreate = () => {
    const type = addCompanyType({
      name,
      description,
      calendarTemplateId: '',
    })
    toast('success', 'Type créé')
    navigate(`/admin/types/${type.id}`)
  }

  const breadcrumbs = [
    { label: 'Admin', href: '/admin/types' },
    { label: 'Types' },
    { label: 'Nouveau' },
  ]

  return (
    <>
      <PageHeader title="Créer un type de société" description="Étape 1/3" breadcrumbs={breadcrumbs} />
      <Card>
        <CardContent className="p-6 space-y-6">
          {step === 1 && (
            <>
              <h3 className="font-semibold">Informations du type</h3>
              <div>
                <label className="block text-sm font-medium text-gray-700">Nom</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="ex: SARL" className="mt-1" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Description</label>
                <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className="mt-1" />
              </div>
              <Button onClick={() => setStep(2)}>Suivant</Button>
            </>
          )}
          {step === 2 && (
            <>
              <h3 className="font-semibold">Calendrier fiscal</h3>
              <p className="text-sm text-muted">Déclaration (mensuelle)</p>
              <div>
                <label className="block text-sm font-medium text-gray-700">Jour d'échéance</label>
                <Input type="number" min={1} max={31} value={declDay} onChange={(e) => setDeclDay(Number(e.target.value))} className="mt-1" />
              </div>
              <p className="text-sm text-muted mt-4">Bilan (annuel)</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Mois</label>
                  <Input type="number" min={1} max={12} value={bilanMonth} onChange={(e) => setBilanMonth(Number(e.target.value))} className="mt-1" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Jour</label>
                  <Input type="number" min={1} max={31} value={bilanDay} onChange={(e) => setBilanDay(Number(e.target.value))} className="mt-1" />
                </div>
              </div>
              <h4 className="font-medium mt-4">Tarification par défaut</h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Déclaration / mois (€)</label>
                  <Input type="number" value={declAmount} onChange={(e) => setDeclAmount(Number(e.target.value))} className="mt-1" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Bilan / an (€)</label>
                  <Input type="number" value={bilanAmount} onChange={(e) => setBilanAmount(Number(e.target.value))} className="mt-1" />
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep(1)}>Retour</Button>
                <Button onClick={() => setStep(3)}>Suivant</Button>
              </div>
            </>
          )}
          {step === 3 && (
            <>
              <h3 className="font-semibold">Récapitulatif</h3>
              <p className="text-sm"><strong>{name}</strong> — {description}</p>
              <p className="text-sm text-muted">Déclaration: jour {declDay} — Bilan: {bilanMonth}/{bilanDay}</p>
              <p className="text-sm text-muted">Tarifs: {declAmount}€/mois, {bilanAmount}€/an</p>
              <div className="flex gap-2 mt-4">
                <Button variant="outline" onClick={() => setStep(2)}>Retour</Button>
                <Button onClick={handleCreate}>Confirmer et créer</Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </>
  )
}
