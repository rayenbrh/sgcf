import { useCallback, useEffect, useState } from 'react'
import { Play, Sparkles, History, FileText, Download } from 'lucide-react'
import { PageHeader, Button, EmptyState } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAuthStore } from '@/store/auth.store'
import { formatDate } from '@/lib/utils'
import { toast } from '@/store/useToastStore'
import { api, requestBlob } from '@/lib/api'
import { mongoId } from '@/lib/formatters'
import { Skeleton } from '@/components/ui/Skeleton'
import { useBreakpoint } from '@/hooks/useBreakpoint'

const ALL_DOC_TYPES = [
  { id: 'report' as const, label: 'Rapport' },
  { id: 'invoice' as const, label: 'Facture' },
  { id: 'quote' as const, label: 'Devis' },
  { id: 'contract' as const, label: 'Contrat' },
  { id: 'letter' as const, label: 'Courrier' },
  { id: 'custom' as const, label: 'Personnalisé' },
]
const CLIENT_DOC_TYPES = ALL_DOC_TYPES.filter((t) => t.id === 'report' || t.id === 'letter')

interface AIRequestRow {
  _id: string
  prompt: string
  documentType: string
  status: string
  createdAt: string
}

interface CompanyMini {
  _id: string
  name: string
}

export function AIStudioPage() {
  const user = useAuthStore((s) => s.user)
  const { isMobile } = useBreakpoint()
  const [companies, setCompanies] = useState<CompanyMini[]>([])
  const [documentType, setDocumentType] = useState<(typeof ALL_DOC_TYPES)[number]['id']>('report')
  const [prompt, setPrompt] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [output, setOutput] = useState('')
  const [activeTab, setActiveTab] = useState<'latex' | 'pdf' | 'history'>('latex')
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<AIRequestRow[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [lastRequestId, setLastRequestId] = useState<string | null>(null)

  const isClient = user?.role === 'client'

  const loadHistory = useCallback(() => {
    setHistoryLoading(true)
    void api
      .get<AIRequestRow[]>('/ai-studio', { page: 1, limit: 20 })
      .then((res) => {
        if (res.success && res.data) {
          setHistory(res.data)
        }
      })
      .finally(() => setHistoryLoading(false))
  }, [])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  useEffect(() => {
    if (!isClient) {
      void api.get<CompanyMini[]>('/companies', { page: 1, limit: 100 }).then((res) => {
        if (res.success && res.data) {
          setCompanies(res.data)
        }
      })
    }
  }, [isClient])

  const handleGenerate = async (): Promise<void> => {
    if (prompt.trim().length < 10) {
      toast('error', 'Le prompt doit contenir au moins 10 caractères.')
      return
    }
    setLoading(true)
    setOutput('')
    try {
      const res = await api.post<{
        aiRequest: { _id: string }
        hasLatex: boolean
        hasPdf: boolean
        message?: string
      }>('/ai-studio/generate', {
        prompt: prompt.trim(),
        documentType,
        companyId: companyId || undefined,
        saveToFolder: false,
      })
      if (res.success && res.data?.aiRequest) {
        const id = mongoId(res.data.aiRequest._id)
        setLastRequestId(id)
        toast('success', res.data.message ?? 'Document généré')
        if (res.data.hasLatex) {
          const blob = await requestBlob(`/ai-studio/${id}/latex`)
          const text = await blob.text()
          setOutput(text)
        } else {
          setOutput('LaTeX indisponible.')
        }
        loadHistory()
      }
    } catch {
      toast('error', 'Échec de la génération')
    } finally {
      setLoading(false)
    }
  }

  const downloadPdf = async (id: string): Promise<void> => {
    try {
      const blob = await requestBlob(`/ai-studio/${id}/pdf`)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `ai-${id}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast('error', 'PDF indisponible')
    }
  }

  const downloadLatex = async (id: string): Promise<void> => {
    try {
      const blob = await requestBlob(`/ai-studio/${id}/latex`)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `ai-${id}.tex`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast('error', 'LaTeX indisponible')
    }
  }

  return (
    <>
      <PageHeader
        title="AI Studio"
        description="Génération de documents assistée"
        breadcrumbs={[{ label: 'AI Studio' }]}
        actions={
          isClient ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-app-surface px-4 py-2 text-sm font-medium text-content-primary">
              <Sparkles className="h-4 w-4 text-primary" />
              {history.length} génération{history.length !== 1 ? 's' : ''}
            </span>
          ) : null
        }
      />
      <div className="rounded-2xl border border-border bg-app-surface p-4 shadow-sm md:p-6">
        <div className={`grid gap-6 ${isMobile ? 'grid-cols-1' : 'lg:grid-cols-3'}`}>
          <Card className="border-border bg-app-surface lg:col-span-1">
            <CardContent className="p-5">
              <h3 className="font-semibold text-content-primary">Type de document</h3>
              <div className="mt-4 space-y-1">
                {(isClient ? CLIENT_DOC_TYPES : ALL_DOC_TYPES).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDocumentType(t.id)}
                    className={`w-full rounded-md px-4 py-2.5 text-left text-sm transition-colors ${
                      documentType === t.id
                        ? 'bg-app-surface2 font-medium text-primary ring-1 ring-border'
                        : 'text-content-secondary hover:bg-app-hover'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {!isClient ? (
                <div className="mt-5">
                  <label htmlFor="ai-company" className="block text-sm font-medium text-content-primary">
                    Contexte société (optionnel)
                  </label>
                  <select
                    id="ai-company"
                    value={companyId}
                    onChange={(e) => setCompanyId(e.target.value)}
                    className="mt-2 w-full rounded-md border border-border-input bg-app-input px-3 py-2 text-sm text-content-primary"
                  >
                    <option value="">—</option>
                    {companies.map((c) => (
                      <option key={mongoId(c._id)} value={mongoId(c._id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </CardContent>
          </Card>
          <Card className="border-border bg-app-surface lg:col-span-1">
            <CardContent className="p-5">
              <h3 className="font-semibold text-content-primary">Prompt</h3>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={isMobile ? 10 : 8}
                placeholder="Décrivez le document à générer (min. 10 caractères)..."
                className="mt-4 w-full rounded-md border border-border-input bg-app-input px-3 py-3 text-sm text-content-primary placeholder:text-content-muted focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <Button className="mt-5 w-full" onClick={() => void handleGenerate()} disabled={loading}>
                <Play className="mr-2 h-4 w-4" />
                {loading ? 'Génération…' : 'Générer'}
              </Button>
            </CardContent>
          </Card>
          <Card className="border-border bg-app-surface lg:col-span-1">
            <CardContent className="p-5">
              <div className="flex gap-2 border-b border-border">
                {(['latex', 'pdf', 'history'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`rounded-t-md border-b-2 px-3 py-2.5 text-sm font-medium ${
                      activeTab === tab
                        ? 'border-primary text-primary'
                        : 'border-transparent text-content-muted hover:text-content-primary'
                    }`}
                  >
                    {tab === 'latex' ? 'LaTeX' : tab === 'pdf' ? 'PDF' : 'Historique'}
                  </button>
                ))}
              </div>
              <div className="mt-4 min-h-[200px]">
                {activeTab === 'latex' && (
                  <pre className="max-h-80 overflow-auto rounded-md bg-app-surface2 p-4 text-xs leading-relaxed text-content-primary ring-1 ring-border">
                    {output || '—'}
                  </pre>
                )}
                {activeTab === 'pdf' && (
                  <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-md bg-app-surface2 text-content-muted ring-1 ring-border">
                    <FileText className="h-12 w-12" />
                    <span className="text-sm">Télécharger le PDF généré</span>
                    {lastRequestId ? (
                      <Button type="button" variant="outline" size="sm" onClick={() => void downloadPdf(lastRequestId)}>
                        <Download className="mr-2 h-4 w-4" /> PDF
                      </Button>
                    ) : (
                      <p className="text-xs">Générez un document d&apos;abord.</p>
                    )}
                  </div>
                )}
                {activeTab === 'history' && (
                  <div className="space-y-2">
                    {historyLoading ? (
                      <Skeleton className="h-20 w-full" />
                    ) : history.length === 0 ? (
                      <EmptyState
                        icon={Sparkles}
                        title="Aucune génération"
                        description="Utilisez l'IA pour générer vos documents comptables."
                        action={{
                          label: 'Nouvelle génération',
                          onClick: () => setActiveTab('latex'),
                          icon: Sparkles,
                        }}
                      />
                    ) : (
                      history.map((r) => (
                        <div
                          key={mongoId(r._id)}
                          className="flex flex-col gap-2 rounded-md border border-border bg-app-surface p-3 text-sm"
                        >
                          <div className="flex items-start gap-2">
                            <History className="h-4 w-4 shrink-0 text-content-muted" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium text-content-primary">{r.prompt || '—'}</p>
                              <p className="mt-0.5 text-xs text-content-muted">
                                {formatDate(r.createdAt)} · {r.documentType} · {r.status}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button type="button" size="sm" variant="outline" onClick={() => void downloadLatex(mongoId(r._id))}>
                              LaTeX
                            </Button>
                            <Button type="button" size="sm" variant="outline" onClick={() => void downloadPdf(mongoId(r._id))}>
                              PDF
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
