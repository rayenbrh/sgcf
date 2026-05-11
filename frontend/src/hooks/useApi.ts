import { useCallback, useEffect, useRef, useState } from 'react'
import type { ApiResponse } from '@/lib/api'

export interface UseApiResult<T> {
  data: T | null
  loading: boolean
  error: string | null
  refetch: () => void
}

export function useApi<T>(fetcher: () => Promise<ApiResponse<T>>, deps: unknown[]): UseApiResult<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  const refetch = useCallback(() => {
    setLoading(true)
    setError(null)
    return fetcherRef
      .current()
      .then((res) => {
        if (res.success && res.data !== undefined) {
          setData(res.data)
        } else {
          setError(res.message || 'Erreur')
          setData(null)
        }
      })
      .catch((e: Error) => {
        setError(e.message || 'Erreur')
        setData(null)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    fetcherRef
      .current()
      .then((res) => {
        if (cancelled) {
          return
        }
        if (res.success && res.data !== undefined) {
          setData(res.data)
        } else {
          setError(res.message || 'Erreur')
          setData(null)
        }
      })
      .catch((e: Error) => {
        if (!cancelled) {
          setError(e.message || 'Erreur')
          setData(null)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { data, loading, error, refetch }
}
