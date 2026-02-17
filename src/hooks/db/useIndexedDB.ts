import { IDBPDatabase } from 'idb'
import { useEffect, useState } from 'react'
import { AppDatabase, getDb } from '../../services/indexedDb-service'

export type useIndexedDbResult = {
  db: IDBPDatabase<AppDatabase> | null
  error: Error | null
  loading: boolean
}
export function useIndexedDB(): useIndexedDbResult {
  const [db, setDb] = useState<useIndexedDbResult['db']>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    let cancelled = false

    getDb()
      .then((database) => {
        if (!cancelled) {
          setDb(database)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err : new Error(String(err)))
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  return {
    db,
    loading,
    error,
  }
}
