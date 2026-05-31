import { useCallback, useEffect, useRef, useState } from 'react'
import { FolderOpen, FolderPlus, FileUp, FileText, ChevronRight } from 'lucide-react'
import { PageHeader, Button, EmptyState, Modal, Input } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { companyBadgeClass } from '@/lib/statusColors'
import { formatDate } from '@/lib/utils'
import { toast } from '@/store/useToastStore'
import { cn } from '@/lib/utils'
import { api, requestBlob } from '@/lib/api'
import { mongoId } from '@/lib/formatters'
import { Skeleton } from '@/components/ui/Skeleton'
import { useBreakpoint } from '@/hooks/useBreakpoint'

interface CompanyMini {
  _id: string
  name: string
}

interface DocNode {
  _id: string
  name: string
  type: 'folder' | 'file'
  companyId: string
  parentId: string | null
  mimeType?: string
  fileSize?: number
  createdAt: string
}

export function DocumentsPage() {
  const { isMobile } = useBreakpoint()
  const [companies, setCompanies] = useState<CompanyMini[]>([])
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null)
  const [parentId, setParentId] = useState<string | null>(null)
  const [nodes, setNodes] = useState<DocNode[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingCompanies, setLoadingCompanies] = useState(true)
  const [companiesError, setCompaniesError] = useState<string | null>(null)
  const [newFolderName, setNewFolderName] = useState('')
  const [modalFolder, setModalFolder] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setCompaniesError(null)
    void api
      .get<CompanyMini[]>('/companies', { page: 1, limit: 100 })
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setCompanies(res.data)
        } else {
          setCompaniesError(res.message ?? 'Impossible de charger les sociétés')
        }
      })
      .catch((e: unknown) => {
        setCompaniesError(e instanceof Error ? e.message : 'Impossible de charger les sociétés')
      })
      .finally(() => setLoadingCompanies(false))
  }, [])

  const loadNodes = useCallback(() => {
    if (!selectedCompanyId) {
      setNodes([])
      return
    }
    setLoading(true)
    const params: Record<string, string | undefined> = { companyId: selectedCompanyId }
    if (parentId) {
      params.parentId = parentId
    }
    void api
      .get<DocNode[]>('/documents/nodes', params)
      .then((res) => {
        if (res.success && res.data) {
          setNodes(res.data)
        }
      })
      .finally(() => setLoading(false))
  }, [selectedCompanyId, parentId])

  useEffect(() => {
    loadNodes()
  }, [loadNodes])

  const breadcrumbTrail: { label: string; folderId: string | null }[] = []
  if (selectedCompanyId) {
    const co = companies.find((c) => mongoId(c._id) === selectedCompanyId)
    breadcrumbTrail.push({ label: co?.name ?? 'Société', folderId: null })
  }

  const handleCreateFolder = async (): Promise<void> => {
    if (!selectedCompanyId || !newFolderName.trim()) {
      return
    }
    try {
      await api.post('/documents/folders', {
        name: newFolderName.trim(),
        companyId: selectedCompanyId,
        parentId: parentId ?? undefined,
      })
      toast('success', 'Dossier créé')
      setNewFolderName('')
      setModalFolder(false)
      loadNodes()
    } catch {
      toast('error', 'Création impossible')
    }
  }

  const uploadFiles = async (files: FileList | null): Promise<void> => {
    if (!files?.length || !selectedCompanyId) {
      return
    }
    setUploading(true)
    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]
        const fd = new FormData()
        fd.append('file', file)
        fd.append('companyId', selectedCompanyId)
        if (parentId) {
          fd.append('parentId', parentId)
        }
        await api.upload('/documents/upload', fd)
      }
      toast('success', 'Fichier(s) téléversé(s)')
      loadNodes()
    } catch {
      toast('error', 'Échec du téléversement')
    } finally {
      setUploading(false)
    }
  }

  const handleDownload = async (node: DocNode): Promise<void> => {
    try {
      const blob = await requestBlob(`/documents/download/${mongoId(node._id)}`)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = node.name
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast('error', 'Téléchargement impossible')
    }
  }

  const folders = nodes.filter((n) => n.type === 'folder')
  const files = nodes.filter((n) => n.type === 'file')

  const sidebar = !isMobile

  if (loadingCompanies) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <>
      <PageHeader title="Gestion documentaire" description="Explorateur de fichiers" breadcrumbs={[{ label: 'Documents' }]} />
      <div className={cn('flex gap-6', isMobile && 'flex-col')}>
        {sidebar ? (
          <Card className="w-64 shrink-0">
            <CardContent className="p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-content-muted">Sociétés</p>
              {companiesError ? (
                <p className="rounded-md border border-status-danger bg-status-dangerBg px-2 py-2 text-xs text-status-danger" role="alert">
                  {companiesError}
                </p>
              ) : null}
              <ul className="space-y-0.5">
                {companies.map((c) => {
                  const id = mongoId(c._id)
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCompanyId(id)
                          setParentId(null)
                        }}
                        className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${
                          selectedCompanyId === id
                            ? 'bg-sidebar-active font-medium text-sidebar-active_text'
                            : 'text-content-secondary hover:bg-app-hover'
                        }`}
                      >
                        {c.name}
                      </button>
                    </li>
                  )
                })}
              </ul>
              {selectedCompanyId ? (
                <>
                  <p className="mt-4 mb-2 text-xs font-semibold uppercase tracking-wide text-content-muted">Actions</p>
                  <button
                    type="button"
                    onClick={() => setModalFolder(true)}
                    className="flex min-h-[44px] w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-primary hover:bg-app-hover"
                  >
                    <FolderPlus className="h-4 w-4" /> Nouveau dossier
                  </button>
                  <button
                    type="button"
                    onClick={() => setParentId(null)}
                    className={`mt-1 w-full rounded-md px-3 py-2 text-left text-sm ${
                      parentId === null ? 'bg-app-surface2 font-medium text-content-primary' : 'text-content-secondary hover:bg-app-hover'
                    }`}
                  >
                    Racine
                  </button>
                </>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        <Card className="flex-1">
          <CardContent className="p-5">
            {isMobile && (
              <div className="mb-4">
                <label htmlFor="doc-company-m" className="mb-1 block text-sm text-content-secondary">
                  Société
                </label>
                <select
                  id="doc-company-m"
                  value={selectedCompanyId ?? ''}
                  onChange={(e) => {
                    setSelectedCompanyId(e.target.value || null)
                    setParentId(null)
                  }}
                  className="w-full rounded-md border border-border-input bg-app-input px-3 py-2 text-sm text-content-primary"
                >
                  <option value="">—</option>
                  {companies.map((c) => (
                    <option key={mongoId(c._id)} value={mongoId(c._id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {selectedCompanyId ? (
                  <div className="mt-2 flex gap-2">
                    <Button type="button" size="sm" variant="outline" className="min-h-[44px]" onClick={() => setModalFolder(true)}>
                      <FolderPlus className="mr-1 h-4 w-4" /> Dossier
                    </Button>
                    <Button type="button" size="sm" variant="outline" className="min-h-[44px]" onClick={() => setParentId(null)}>
                      Racine
                    </Button>
                  </div>
                ) : null}
              </div>
            )}

            {breadcrumbTrail.length > 0 && parentId === null && (
              <nav className="mb-4 flex flex-wrap items-center gap-1 text-sm text-content-secondary">
                {breadcrumbTrail.map((item, i) => (
                  <span key={`${item.label}-${i}`} className="flex items-center gap-1">
                    {i > 0 ? <ChevronRight className="h-4 w-4 text-content-muted" /> : null}
                    <span className="font-medium text-content-primary">{item.label}</span>
                  </span>
                ))}
              </nav>
            )}
            {parentId ? (
              <nav className="mb-4 flex items-center gap-1 text-sm">
                <button type="button" className="text-primary hover:underline" onClick={() => setParentId(null)}>
                  Racine
                </button>
                <ChevronRight className="h-4 w-4" />
                <span className="text-content-muted">Sous-dossier</span>
              </nav>
            ) : null}

            {!selectedCompanyId ? (
              <EmptyState
                icon={FolderOpen}
                title="Sélectionnez une société"
                description="Choisissez une société pour parcourir les documents."
              />
            ) : (
              <>
                <div
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDragOver(true)
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setDragOver(false)
                    void uploadFiles(e.dataTransfer.files)
                  }}
                  className={`mb-4 rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                    dragOver ? 'border-primary bg-app-surface2' : 'border-border bg-app-surface2/50'
                  }`}
                >
                  <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-md border border-border bg-app-surface px-4 py-2 text-sm font-medium text-content-primary hover:bg-app-hover">
                    <FileUp className="mr-2 h-4 w-4" />
                    {uploading ? 'Téléversement…' : 'Choisir des fichiers'}
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      multiple
                      disabled={uploading}
                      onChange={(e) => void uploadFiles(e.target.files)}
                    />
                  </label>
                  <p className="mt-2 text-xs text-content-muted">ou glissez-déposez des fichiers ici</p>
                </div>
                {loading ? (
                  <Skeleton className="h-32 w-full" />
                ) : (
                  <ul className="space-y-2">
                    {folders.map((f) => (
                      <li key={mongoId(f._id)}>
                        <button
                          type="button"
                          onClick={() => setParentId(mongoId(f._id))}
                          className="flex min-h-[44px] w-full items-center gap-3 rounded-lg border border-border bg-app-surface p-3 text-left shadow-sm transition-colors hover:bg-app-hover"
                        >
                          <span
                            className={cn(
                              'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                              companyBadgeClass(selectedCompanyId ?? ''),
                            )}
                          >
                            <FolderOpen className="h-5 w-5" />
                          </span>
                          <span className="font-medium text-content-primary">{f.name}</span>
                          <ChevronRight className="ml-auto h-4 w-4 text-content-muted" />
                        </button>
                      </li>
                    ))}
                    {files.map((file) => (
                      <li key={mongoId(file._id)}>
                        <button
                          type="button"
                          onClick={() => void handleDownload(file)}
                          className="flex min-h-[44px] w-full items-center gap-3 rounded-lg border border-border bg-app-surface p-3 text-left shadow-sm transition-colors hover:bg-app-hover"
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-app-surface2">
                            <FileText className="h-5 w-5 text-content-muted" />
                          </span>
                          <span className="flex-1 font-medium text-content-primary">{file.name}</span>
                          <span className="text-xs text-content-muted">{formatDate(file.createdAt)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {!loading && folders.length === 0 && files.length === 0 ? (
                  <EmptyState
                    icon={FolderOpen}
                    title="Dossier vide"
                    description="Téléversez des documents ou créez des sous-dossiers."
                    action={{
                      label: 'Téléverser',
                      onClick: () => fileInputRef.current?.click(),
                      icon: FileUp,
                    }}
                  />
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {isMobile && selectedCompanyId ? (
        <Button
          type="button"
          className="fixed bottom-6 right-6 z-10 flex h-14 w-14 min-h-[56px] min-w-[56px] items-center justify-center rounded-full shadow-lg"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Téléverser"
        >
          <FileUp className="h-6 w-6" />
        </Button>
      ) : null}

      <Modal open={modalFolder} onClose={() => setModalFolder(false)} title="Nouveau dossier">
        <div className="space-y-4">
          <div>
            <label htmlFor="folder-name" className="block text-sm font-medium text-content-primary">
              Nom du dossier
            </label>
            <Input
              id="folder-name"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Nom"
              className="mt-1"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalFolder(false)}>
              Annuler
            </Button>
            <Button onClick={() => void handleCreateFolder()} disabled={!newFolderName.trim()}>
              Créer
            </Button>
          </div>
        </div>
      </Modal>

    </>
  )
}
