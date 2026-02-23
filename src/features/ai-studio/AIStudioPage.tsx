import { useState } from 'react'
import { Play, Sparkles, History, FileText } from 'lucide-react'
import { PageHeader, Button } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { useAuthStore } from '@/store/useStore'
import { formatDate } from '@/lib/utils'
import { toast } from '@/store/useToastStore'
import { motion } from 'framer-motion'

const MOCK_LATEX = '\\documentclass{article}\n\\begin{document}\n\\section{Document généré}\nContenu simulé pour la démo.\n\\end{document}'

export function AIStudioPage() {
  const user = useAuthStore((s) => s.user)
  const templates = useAppStore((s) => s.aiTemplates)
  const aiRuns = useAppStore((s) => s.aiRuns)
  const addAIRun = useAppStore((s) => s.addAIRun)
  const companies = useAppStore((s) => s.companies)
  const [selectedTemplateId, setSelectedTemplateId] = useState(templates[0]?.id ?? '')
  const [prompt, setPrompt] = useState('')
  const [output, setOutput] = useState('')
  const [activeTab, setActiveTab] = useState<'latex' | 'pdf' | 'history'>('latex')
  const [companyId, setCompanyId] = useState('')
  const [loading, setLoading] = useState(false)

  const isClient = user?.role === 'client'
  const allowedTemplates = user ? templates.filter((t) => t.allowedRoles.includes(user.role)) : []
  const myRunsCount = user ? aiRuns.filter((r) => r.createdBy === user.id).length : 0

  const handleGenerate = () => {
    setLoading(true)
    setTimeout(() => {
      setOutput(MOCK_LATEX)
      addAIRun({
        templateId: selectedTemplateId,
        prompt,
        latex: MOCK_LATEX,
        createdBy: user?.id ?? '',
        companyId: companyId || undefined,
      })
      toast('success', 'Génération terminée (simulée)')
      setLoading(false)
    }, 1500)
  }

  const handleCompilePDF = () => {
    toast('success', 'PDF créé dans le dossier société (simulé)')
  }

  return (
    <>
      <PageHeader
        title="AI Studio"
        description="Génération de documents assistée"
        breadcrumbs={[{ label: 'AI Studio' }]}
        actions={
          isClient ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-glass dark:bg-slate-700/80 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 backdrop-blur-md ring-1 ring-slate-200/60 dark:ring-slate-600">
              <Sparkles className="h-4 w-4 text-primary-500" />
              {myRunsCount} génération{myRunsCount !== 1 ? 's' : ''}
            </span>
          ) : null
        }
      />
      <div className="rounded-2xl bg-gradient-to-br from-slate-800/95 via-primary-900/20 to-slate-800/95 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-6 shadow-soft dark:shadow-dark-soft">
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="border-white/10 dark:border-slate-600/50 bg-glass dark:bg-slate-800/70 backdrop-blur-md lg:col-span-1">
            <CardContent className="p-5">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">Modèles</h3>
              <div className="mt-4 space-y-1">
                {allowedTemplates.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTemplateId(t.id)}
                    className={`w-full rounded-xl px-4 py-2.5 text-left text-sm transition-all duration-200 ${selectedTemplateId === t.id ? 'bg-gradient-to-r from-primary-500/15 to-primary-700/15 dark:from-primary-500/25 dark:to-primary-700/25 font-medium text-primary-700 dark:text-primary-200 ring-1 ring-primary-200 dark:ring-primary-500/50' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
              {!isClient && (
                <div className="mt-5">
                  <label id="ai-company-label" className="block text-sm font-medium text-slate-700">Contexte société (optionnel)</label>
                  <select
                    aria-labelledby="ai-company-label"
                    value={companyId}
                    onChange={(e) => setCompanyId(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm focus:border-primary-300 focus:ring-2 focus:ring-primary-500/20"
                  >
                    <option value="">—</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </CardContent>
          </Card>
          <Card className="border-white/10 dark:border-slate-600/50 bg-glass dark:bg-slate-800/70 backdrop-blur-md lg:col-span-1">
            <CardContent className="p-5">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">Prompt</h3>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={8}
                placeholder="Décrivez le document à générer..."
                className="mt-4 w-full rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700/50 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
              <Button className="mt-5 w-full rounded-full" onClick={handleGenerate} disabled={loading}>
                <Play className="mr-2 h-4 w-4" />
                {loading ? (
                  <span className="inline-flex items-center gap-2">
                    <motion.span
                      animate={{ opacity: [0.5, 1, 0.5] }}
                      transition={{ duration: 1.2, repeat: Infinity }}
                    >
                      Génération…
                    </motion.span>
                    <span className="h-4 w-4 rounded-full border-2 border-primary-300 border-t-primary-600 animate-spin" />
                  </span>
                ) : (
                  'Générer'
                )}
              </Button>
            </CardContent>
          </Card>
          <Card className="border-white/10 dark:border-slate-600/50 bg-glass dark:bg-slate-800/70 backdrop-blur-md lg:col-span-1">
            <CardContent className="p-5">
              <div className="flex gap-2 border-b border-slate-200/60 dark:border-slate-600">
                {(['latex', 'pdf', 'history'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`rounded-t-xl border-b-2 px-3 py-2.5 text-sm font-medium transition-colors duration-200 ${activeTab === tab ? 'border-primary-500 text-primary-600 dark:text-primary-400' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
                  >
                    {tab === 'latex' ? 'LaTeX' : tab === 'pdf' ? 'Aperçu PDF' : 'Historique'}
                  </button>
                ))}
              </div>
              <div className="mt-4 min-h-[200px]">
                {activeTab === 'latex' && (
                  <pre className="overflow-auto rounded-xl2 bg-slate-900 p-4 text-xs leading-relaxed text-slate-200 shadow-inner ring-1 ring-slate-700">
                    {output || '—'}
                  </pre>
                )}
                {activeTab === 'pdf' && (
                  <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-xl2 bg-slate-800/80 text-slate-400 ring-1 ring-slate-700">
                    <FileText className="h-12 w-12" />
                    <span className="text-sm">Aperçu PDF (placeholder)</span>
                    {output && (
                      <Button variant="outline" size="sm" className="mt-2" onClick={handleCompilePDF}>
                        Compiler PDF
                      </Button>
                    )}
                  </div>
                )}
                {activeTab === 'history' && (
                  <div className="space-y-2">
                    {aiRuns.slice(0, 10).map((r) => (
                      <motion.div
                        key={r.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center gap-3 rounded-xl border border-slate-200/60 dark:border-slate-600 bg-white/80 dark:bg-slate-700/50 p-3 text-sm transition-all duration-200 hover:shadow-card"
                      >
                        <History className="h-4 w-4 shrink-0 text-slate-400" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-slate-900 dark:text-slate-100">{r.prompt || '—'}</p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{formatDate(r.createdAt)}</p>
                        </div>
                      </motion.div>
                    ))}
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
