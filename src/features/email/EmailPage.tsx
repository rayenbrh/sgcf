import { useState } from 'react'
import { Mail, Send, Inbox, FileText, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { formatDate } from '@/lib/utils'
import { Button, Modal } from '@/components/ui'
import { toast } from '@/store/useToastStore'

const FOLDERS = [
  { id: 'inbox', label: 'Boîte de réception', icon: Inbox },
  { id: 'sent', label: 'Envoyés', icon: Send },
  { id: 'drafts', label: 'Brouillons', icon: FileText },
  { id: 'trash', label: 'Corbeille', icon: Trash2 },
]

export function EmailPage() {
  const threads = useAppStore((s) => s.emailThreads)
  const [folder, setFolder] = useState('inbox')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [composeOpen, setComposeOpen] = useState(false)

  const filtered = threads.filter((t) => t.folder === folder)
  const selected = threads.find((t) => t.id === selectedId)

  return (
    <>
      <PageHeader
        title="Email"
        description="Messagerie"
        breadcrumbs={[{ label: 'Email' }]}
        actions={
          <Button onClick={() => setComposeOpen(true)}>
            <Mail className="mr-2 h-4 w-4" />
            Nouveau message
          </Button>
        }
      />
      <div className="flex h-[calc(100vh-12rem)] gap-4">
        <Card className="w-48 shrink-0">
          <CardContent className="p-2">
            {FOLDERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFolder(f.id)}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm ${folder === f.id ? 'bg-primary-light text-primary font-medium' : 'hover:bg-gray-100'}`}
              >
                <f.icon className="h-4 w-4" />
                {f.label}
              </button>
            ))}
          </CardContent>
        </Card>
        <Card className="flex min-w-0 flex-1">
          <div className="flex h-full">
            <div className="w-80 shrink-0 border-r border-border overflow-y-auto">
              {filtered.length === 0 ? (
                <div className="p-4 text-sm text-muted">Aucun message</div>
              ) : (
                <ul>
                  {filtered.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(t.id)}
                        className={`w-full border-b border-border p-4 text-left hover:bg-gray-50 ${selectedId === t.id ? 'bg-primary/5' : ''}`}
                      >
                        <p className="font-medium truncate">{t.from}</p>
                        <p className="text-sm text-muted truncate">{t.subject}</p>
                        <p className="text-xs text-muted">{formatDate(t.date)}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex-1 overflow-auto p-5">
              {selected ? (
                <>
                  <h2 className="text-lg font-semibold">{selected.subject}</h2>
                  <p className="text-sm text-muted">De : {selected.from} — {formatDate(selected.date)}</p>
                  <p className="mt-4 text-sm">{selected.preview}</p>
                  <p className="mt-4 text-xs text-muted">Lien client/société/tâche : (simulé)</p>
                </>
              ) : (
                <div className="flex h-full items-center justify-center text-muted text-sm">Sélectionnez un message</div>
              )}
            </div>
          </div>
        </Card>
      </div>
      <Modal open={composeOpen} onClose={() => setComposeOpen(false)} title="Nouveau message">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">À</label>
            <input type="text" className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" placeholder="email@exemple.fr" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Sujet</label>
            <input type="text" className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" placeholder="Sujet" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Message</label>
            <textarea rows={4} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm" placeholder="Message..." />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setComposeOpen(false)}>Annuler</Button>
            <Button onClick={() => { toast('info', 'Envoi simulé'); setComposeOpen(false); }}>Assistance AI (simulé)</Button>
            <Button onClick={() => { toast('success', 'Message envoyé (simulé)'); setComposeOpen(false); }}>Envoyer</Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
