import { PageHeader, Button, Input } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAuthStore } from '@/store/useStore'
import { User, Bell, Lock, Server } from 'lucide-react'
import { toast } from '@/store/useToastStore'

export function SettingsPage() {
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.role === 'admin'

  return (
    <>
      <PageHeader title="Paramètres" description="Profil et préférences" breadcrumbs={[{ label: 'Paramètres' }]} />
      <div className="space-y-6">
        <Card>
          <CardContent className="p-5">
            <h3 className="flex items-center gap-2 font-semibold text-gray-900">
              <User className="h-5 w-5" />
              Profil
            </h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-gray-700">Nom</label>
                <Input defaultValue={user?.name} className="mt-1" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Email</label>
                <Input defaultValue={user?.email} type="email" className="mt-1" disabled />
              </div>
            </div>
            <Button className="mt-4" onClick={() => toast('success', 'Profil mis à jour (simulé)')}>
              Enregistrer
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <h3 className="flex items-center gap-2 font-semibold text-gray-900">
              <Bell className="h-5 w-5" />
              Notifications
            </h3>
            <div className="mt-4 space-y-3">
              <label className="flex items-center gap-2">
                <input type="checkbox" defaultChecked />
                <span className="text-sm">Email pour les échéances à venir</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" defaultChecked />
                <span className="text-sm">Rappels factures</span>
              </label>
            </div>
            <Button className="mt-4" variant="outline" onClick={() => toast('success', 'Préférences enregistrées')}>
              Enregistrer
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <h3 className="flex items-center gap-2 font-semibold text-gray-900">
              <Lock className="h-5 w-5" />
              Sécurité
            </h3>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Nouveau mot de passe</label>
                <Input type="password" placeholder="••••••••" className="mt-1" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Confirmer</label>
                <Input type="password" placeholder="••••••••" className="mt-1" />
              </div>
            </div>
            <Button className="mt-4" onClick={() => toast('success', 'Mot de passe modifié (simulé)')}>
              Changer le mot de passe
            </Button>
          </CardContent>
        </Card>
        {isAdmin && (
          <Card>
            <CardContent className="p-5">
              <h3 className="flex items-center gap-2 font-semibold text-gray-900">
                <Server className="h-5 w-5" />
                Configuration système (Admin)
              </h3>
              <p className="mt-2 text-sm text-muted">Fournisseur AI, clés API (placeholders)</p>
              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">URL API AI</label>
                  <Input placeholder="https://api.openai.com/..." className="mt-1" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Clé API</label>
                  <Input type="password" placeholder="sk-..." className="mt-1" />
                </div>
              </div>
              <Button className="mt-4" variant="outline" onClick={() => toast('info', 'Configuration enregistrée (simulé)')}>
                Enregistrer
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  )
}
