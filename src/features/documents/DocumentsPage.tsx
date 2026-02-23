import { useState } from 'react'
import { FolderOpen, FolderPlus, FileUp, FileText, ChevronRight } from 'lucide-react'
import { PageHeader, Button, EmptyState, Modal } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { useFilteredClients } from '@/store/useStore'
import { companyBadgeClass } from '@/lib/statusColors'
import { formatDate } from '@/lib/utils'
import { toast } from '@/store/useToastStore'
import { AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'

export function DocumentsPage() {
  const clients = useFilteredClients()
  const companies = useAppStore((s) => s.companies)
  const folders = useAppStore((s) => s.folders)
  const files = useAppStore((s) => s.files)
  const addFolder = useAppStore((s) => s.addFolder)
  const addFile = useAppStore((s) => s.addFile)
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null)
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const [newFolderName, setNewFolderName] = useState('')
  const [modalFolder, setModalFolder] = useState(false)
  const [previewFile, setPreviewFile] = useState<{ name: string; mimeType: string } | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const companyFolders = selectedCompanyId ? folders.filter((f) => f.companyId === selectedCompanyId) : []
  const rootFolders = companyFolders.filter((f) => !f.parentId)
  const currentChildren = selectedFolderId
    ? companyFolders.filter((f) => f.parentId === selectedFolderId)
    : rootFolders
  const currentFiles = selectedFolderId ? files.filter((f) => f.folderId === selectedFolderId) : []

  const myCompanyIds = companies.filter((c) => clients.some((cl) => cl.id === c.clientId)).map((c) => c.id)
  const myCompanies = companies.filter((c) => myCompanyIds.includes(c.id))

  const breadcrumbItems = []
  if (selectedCompanyId) {
    breadcrumbItems.push({ label: companies.find((c) => c.id === selectedCompanyId)?.name ?? '', id: null })
    if (selectedFolderId) {
      const f = folders.find((fold) => fold.id === selectedFolderId)
      if (f) breadcrumbItems.push({ label: f.name, id: selectedFolderId })
    }
  }

  const handleCreateFolder = () => {
    if (!selectedCompanyId || !newFolderName.trim()) return
    const root = folders.find((f) => f.companyId === selectedCompanyId && !f.parentId)
    addFolder({
      name: newFolderName.trim(),
      parentId: selectedFolderId ?? root?.id ?? null,
      clientId: companies.find((co) => co.id === selectedCompanyId)?.clientId ?? '',
      companyId: selectedCompanyId,
    })
    toast('success', 'Dossier créé')
    setNewFolderName('')
    setModalFolder(false)
  }

  const handleFakeUpload = () => {
    if (!selectedFolderId) return
    addFile({
      name: `Document_${Date.now()}.pdf`,
      folderId: selectedFolderId,
      mimeType: 'application/pdf',
      size: 0,
    })
    toast('success', 'Fichier ajouté')
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    if (selectedFolderId) handleFakeUpload()
  }

  return (
    <>
      <PageHeader title="Gestion documentaire" description="Explorateur de fichiers" breadcrumbs={[{ label: 'Documents' }]} />
      <div className="flex gap-6">
        <Card className="w-64 shrink-0">
          <CardContent className="p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Clients / Sociétés</p>
            <ul className="space-y-0.5">
              {myCompanies.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => { setSelectedCompanyId(c.id); setSelectedFolderId(null); }}
                    className={`w-full rounded-xl px-3 py-2 text-left text-sm transition-all duration-200 ${selectedCompanyId === c.id ? 'bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 font-medium' : 'text-slate-600 dark:text-slate-400 hover:bg-primary-50 dark:hover:bg-slate-700 hover:translate-x-0.5'}`}
                  >
                    {c.name}
                  </button>
                </li>
              ))}
            </ul>
            {selectedCompanyId && (
              <>
                <p className="mt-4 mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Dossiers</p>
                <button
                  type="button"
                  onClick={() => setModalFolder(true)}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-primary-600 dark:text-primary-400 transition-all duration-200 hover:bg-primary-50 dark:hover:bg-slate-700 hover:translate-x-0.5"
                >
                  <FolderPlus className="h-4 w-4" /> Nouveau dossier
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFolderId(null)}
                  className={`mt-1 w-full rounded-xl px-3 py-2 text-left text-sm transition-all duration-200 ${!selectedFolderId ? 'bg-primary-100 dark:bg-primary-900/40 font-medium text-primary-700 dark:text-primary-300' : 'text-slate-600 dark:text-slate-400 hover:bg-primary-50 dark:hover:bg-slate-700 hover:translate-x-0.5'}`}
                >
                  Racine
                </button>
                {rootFolders.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedFolderId(f.id)}
                    className={`mt-1 w-full rounded-xl px-3 py-2 text-left text-sm flex items-center gap-2 transition-all duration-200 ${selectedFolderId === f.id ? 'bg-primary-100 dark:bg-primary-900/40 font-medium text-primary-700 dark:text-primary-300' : 'text-slate-600 dark:text-slate-400 hover:bg-primary-50 dark:hover:bg-slate-700 hover:translate-x-0.5'}`}
                  >
                    <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', companyBadgeClass(f.companyId))}>
                      <FolderOpen className="h-4 w-4" />
                    </span> {f.name}
                  </button>
                ))}
              </>
            )}
          </CardContent>
        </Card>
        <Card className="flex-1">
          <CardContent className="p-5">
            {/* Breadcrumb with underline animation */}
            {breadcrumbItems.length > 0 && (
              <nav className="mb-4 flex items-center gap-1 text-sm text-slate-600">
                {breadcrumbItems.map((item, i) => (
                  <span key={item.id ?? 'root'} className="flex items-center gap-1">
                    {i > 0 && <ChevronRight className="h-4 w-4 text-slate-400" />}
                    <button
                      type="button"
                      onClick={() => item.id !== null && setSelectedFolderId(item.id)}
                      className="relative font-medium transition-colors hover:text-primary-600 after:absolute after:bottom-0 after:left-0 after:h-px after:w-0 after:bg-primary-500 after:transition-all after:duration-200 hover:after:w-full"
                    >
                      {item.label}
                    </button>
                  </span>
                ))}
              </nav>
            )}
            {!selectedCompanyId ? (
              <EmptyState title="Sélectionnez une société" description="Choisissez une société dans la liste à gauche." icon={<FolderOpen className="h-12 w-12 text-primary-400" />} />
            ) : (
              <>
                <div
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  className={`mb-4 rounded-xl2 border-2 border-dashed p-6 text-center transition-all duration-200 ${dragOver ? 'border-primary-400 bg-primary-50/50' : 'border-slate-200 bg-slate-50/30 hover:border-primary-200'}`}
                >
                  <Button variant="outline" size="sm" onClick={handleFakeUpload} disabled={!selectedFolderId}>
                    <FileUp className="mr-2 h-4 w-4" /> Téléverser (simulé)
                  </Button>
                  <p className="mt-2 text-xs text-slate-500">ou glissez-déposez des fichiers ici</p>
                </div>
                <ul className="space-y-2">
                  {currentChildren.map((f) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedFolderId(f.id)}
                        className="flex w-full items-center gap-3 rounded-xl2 border border-slate-200/80 dark:border-slate-600/80 bg-surface dark:bg-slate-800/80 p-3 text-left shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-200/60 dark:hover:border-primary-500/40 hover:shadow-card-hover"
                      >
                        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', companyBadgeClass(f.companyId))}>
                          <FolderOpen className="h-5 w-5" />
                        </span>
                        <span className="font-medium text-slate-900 dark:text-slate-100">{f.name}</span>
                        <ChevronRight className="ml-auto h-4 w-4 text-slate-400" />
                      </button>
                    </li>
                  ))}
                  {currentFiles.map((file) => (
                    <li key={file.id}>
                      <button
                        type="button"
                        onClick={() => setPreviewFile({ name: file.name, mimeType: file.mimeType })}
                        className="flex w-full items-center gap-3 rounded-xl2 border border-slate-200/80 dark:border-slate-600/80 bg-surface dark:bg-slate-800/80 p-3 text-left shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-200/60 dark:hover:border-primary-500/40 hover:shadow-card-hover"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-700">
                          <FileText className="h-5 w-5 text-slate-500 dark:text-slate-400" />
                        </span>
                        <span className="flex-1 font-medium text-slate-900 dark:text-slate-100">{file.name}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">{formatDate(file.createdAt)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                {currentChildren.length === 0 && currentFiles.length === 0 && (
                  <EmptyState title="Dossier vide" description="Créez un sous-dossier ou téléversez un fichier." />
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Modal open={modalFolder} onClose={() => setModalFolder(false)} title="Nouveau dossier">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Nom du dossier</label>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-primary-300 focus:ring-2 focus:ring-primary-500/20"
              placeholder="Nom"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalFolder(false)}>Annuler</Button>
            <Button onClick={handleCreateFolder} disabled={!newFolderName.trim()}>Créer</Button>
          </div>
        </div>
      </Modal>

      <AnimatePresence>
        {previewFile && (
          <Modal open onClose={() => setPreviewFile(null)} title={previewFile.name}>
            <div className="relative overflow-hidden rounded-xl2 bg-slate-100">
              <div className="absolute inset-0 bg-slate-900/20 backdrop-blur-sm" aria-hidden />
              <div className="relative flex h-96 items-center justify-center p-6 text-slate-500">
                Aperçu (placeholder) — {previewFile.mimeType}
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </>
  )
}
