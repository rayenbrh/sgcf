import { useCallback, useEffect, useState } from 'react'
import type { ApiResponse } from '@/lib/api'

export interface PaginatedState<T> {
  items: T[]
  page: number
  limit: number
  total: number
  totalPages: number
  loading: boolean
  error: string | null
  setPage: (p: number) => void
  refetch: () => void
}

export function usePaginatedApi<T>(
  fetcher: (page: number, limit: number) => Promise<ApiResponse<T[]>>,
  initialLimit = 20,
  deps: unknown[] = []
): PaginatedState<T> {
  const [page, setPageState] = useState(1)
  const [limit] = useState(initialLimit)
  const [items, setItems] = useState<T[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    (p: number) => {
      setLoading(true)
      setError(null)
      return fetcher(p, limit)
        .then((res) => {
          if (res.success && res.data) {
            setItems(res.data)
            if (res.pagination) {
              setTotal(res.pagination.total)
              setTotalPages(res.pagination.totalPages)
            }
          } else {
            setError(res.message || 'Erreur')
          }
        })
        .catch((e: Error) => {
          setError(e.message || 'Erreur')
        })
        .finally(() => {
          setLoading(false)
        })
    },
    [fetcher, limit]
  )

  useEffect(() => {
    void load(page)
  }, [load, page, ...deps])

  const setPage = useCallback((p: number) => {
    setPageState(Math.max(1, p))
  }, [])

  const refetch = useCallback(() => {
    void load(page)
  }, [load, page])

  return { items, page, limit, total, totalPages, loading, error, setPage, refetch }
}
