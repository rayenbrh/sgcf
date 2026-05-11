import { useState } from 'react'
import { PageHeader } from '@/components/ui'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useAuthStore } from '@/store/auth.store'
import { api } from '@/lib/api'
import { toast } from '@/store/useToastStore'

export function SettingsPage() {
  const user = useAuthStore((s) => s.user)
  const loadMe = useAuthStore((s) => s.loadMe)
  const [name, setName] = useState(user?.name ?? '')
  const [saving, setSaving] = useState(false)

  const submit = async (): Promise<void> => {
    if (!name.trim()) {
      return
    }
    setSaving(true)
    try {
      await api.patch('/auth/me', { name: name.trim() })
      await loadMe()
      toast('success', 'Profil mis à jour')
    } catch {
      toast('error', 'Échec de la mise à jour')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader title="Paramètres" description="Votre compte" breadcrumbs={[{ label: 'Paramètres' }]} />
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle>Profil</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium text-content-secondary">Nom</label>
            <Input className="mt-1" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="text-sm font-medium text-content-secondary">Email</label>
            <Input className="mt-1" value={user?.email ?? ''} disabled />
          </div>
          <Button onClick={() => void submit()} disabled={saving}>
            Enregistrer
          </Button>
        </CardContent>
      </Card>
    </>
  )
}
