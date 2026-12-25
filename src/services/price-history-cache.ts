import { QueryClient, QueryKey } from '@tanstack/react-query'
import {
  PersistedClient,
  Persister,
  persistQueryClientRestore,
  persistQueryClientSave,
} from '@tanstack/react-query-persist-client'
import { DBSchema, IDBPDatabase, openDB } from 'idb'
import { authStore } from './localStorage-service'

interface CacheDatabase extends DBSchema {
  clients: { key: string; value: PersistedClient }
}

type Loader<T> = (signal: AbortSignal) => Promise<T>

class CorruptCacheError extends Error {}

let connection: Promise<IDBPDatabase<CacheDatabase>> | null = null
const database = () => {
  if (!connection) {
    connection = openDB<CacheDatabase>('price-history-cache', 1, {
      upgrade(db) {
        db.createObjectStore('clients')
      },
    })
    connection.catch(() => {
      connection = null
    })
  }
  return connection
}

const makePersister = (scope: string): Persister => ({
  persistClient: async (client) => {
    await (await database()).put('clients', client, scope)
  },
  restoreClient: async () => (await database()).get('clients', scope),
  removeClient: async () => (await database()).delete('clients', scope),
})

const versionKey = (scope: string, folder: string, kind: string, id = '') =>
  JSON.stringify(['price-history-version', scope, folder, kind, id])

const version = (scope: string, folder: string, kind: string, id = '') =>
  localStorage.getItem(versionKey(scope, folder, kind, id)) || '0'

const changeVersion = (
  scope: string,
  folder: string,
  kind: string,
  id = '',
) => {
  const value = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
  localStorage.setItem(versionKey(scope, folder, kind, id), value)
}

const abortError = () => new DOMException('Загрузка отменена', 'AbortError')

export class PriceHistoryCache {
  private client = new QueryClient({
    defaultOptions: {
      queries: { staleTime: Infinity, gcTime: Infinity, retry: false },
    },
  })
  private restores = new Map<string, Promise<void>>()
  private writes = new Map<string, Promise<void>>()
  private revisions = new Map<string, number>()
  private savedRevisions = new Map<string, number>()
  private consumers = new Map<
    string,
    { count: number; promise: Promise<unknown> }
  >()

  private enqueue(scope: string, operation: () => Promise<void>) {
    const previous = this.writes.get(scope) || Promise.resolve()
    const current = previous.then(operation, operation)
    this.writes.set(scope, current)
    return current
  }

  private markChanged(scope: string) {
    this.revisions.set(scope, (this.revisions.get(scope) || 0) + 1)
  }

  private assertScope(scope: string) {
    if (authStore.cacheScope() !== scope) {
      throw new Error('Авторизация Google изменилась во время загрузки истории')
    }
  }

  private async restore(scope: string) {
    let pending = this.restores.get(scope)
    if (!pending) {
      pending = (async () => {
        const persister = makePersister(scope)
        const saved = await persister.restoreClient()
        let discarded = false
        await persistQueryClientRestore({
          queryClient: this.client,
          maxAge: Infinity,
          persister: {
            ...persister,
            restoreClient: async () => saved,
            removeClient: async () => {
              discarded = true
            },
          },
        })
        if (discarded) {
          this.client.removeQueries({
            predicate: (query) =>
              query.queryKey[0] === 'price-history' &&
              query.queryKey[1] === scope,
          })
          await persister.removeClient()
          throw new CorruptCacheError(
            'Повреждённый локальный кэш истории цен удалён. Повторите загрузку.',
          )
        }
      })()
      this.restores.set(scope, pending)
      pending.catch(() => {
        if (this.restores.get(scope) === pending) {
          this.restores.delete(scope)
        }
      })
    }
    await pending
  }

  private isCurrent(key: QueryKey, scope: string) {
    if (
      key[0] !== 'price-history' ||
      key[1] !== scope ||
      typeof key[2] !== 'string'
    ) {
      return false
    }
    const folder = key[2]
    if (key[3] !== version(scope, folder, 'folder')) {
      return false
    }
    if (key[4] === 'list') {
      return key[5] === version(scope, folder, 'list')
    }
    return (
      key[4] === 'file' &&
      typeof key[5] === 'string' &&
      key[6] === version(scope, folder, 'file', key[5])
    )
  }

  private persist(scope: string) {
    return this.enqueue(scope, async () => {
      this.assertScope(scope)
      const revision = this.revisions.get(scope) || 0
      if (revision === (this.savedRevisions.get(scope) || 0)) {
        return
      }
      try {
        await persistQueryClientSave({
          queryClient: this.client,
          persister: makePersister(scope),
          dehydrateOptions: {
            shouldDehydrateQuery: (query) =>
              query.state.status === 'success' &&
              this.isCurrent(query.queryKey, scope),
            shouldDehydrateMutation: () => false,
          },
        })
        this.savedRevisions.set(scope, revision)
      } catch (error) {
        console.error('Ошибка сохранения кэша истории цен', error)
        throw new Error(
          'Не удалось сохранить кэш истории цен. Проверьте доступность и свободное место IndexedDB.',
        )
      }
    })
  }

  private async fetch<T>(
    scope: string,
    key: QueryKey,
    signal: AbortSignal,
    loader: Loader<T>,
  ): Promise<T> {
    this.assertScope(scope)
    if (!this.isCurrent(key, scope)) {
      throw new Error(
        'Резервные копии изменились во время загрузки. Повторите запрос.',
      )
    }
    if (signal.aborted) {
      throw abortError()
    }
    const hash = JSON.stringify(key)
    let entry = this.consumers.get(hash)
    if (!entry) {
      const promise = this.client.fetchQuery({
        queryKey: key,
        queryFn: async ({ signal: querySignal }) => {
          const value = await loader(querySignal)
          this.markChanged(scope)
          return value
        },
      })
      entry = { count: 0, promise }
      this.consumers.set(hash, entry)
      promise.then(
        () => {
          if (this.consumers.get(hash)?.promise === promise) {
            this.consumers.delete(hash)
          }
        },
        () => {
          if (this.consumers.get(hash)?.promise === promise) {
            this.consumers.delete(hash)
          }
        },
      )
    }
    const current = entry
    current.count += 1
    return new Promise<T>((resolve, reject) => {
      let finished = false
      const finish = () => {
        if (finished) {
          return false
        }
        finished = true
        signal.removeEventListener('abort', onAbort)
        current.count -= 1
        return true
      }
      const onAbort = () => {
        if (finish()) {
          if (!current.count && this.consumers.get(hash) === current) {
            this.consumers.delete(hash)
            void this.client.cancelQueries({ queryKey: key, exact: true })
          }
          reject(abortError())
        }
      }
      signal.addEventListener('abort', onAbort, { once: true })
      if (signal.aborted) {
        onAbort()
      }
      current.promise.then(
        (value) => {
          if (finish()) {
            try {
              this.assertScope(scope)
              if (!this.isCurrent(key, scope)) {
                throw new Error(
                  'Резервные копии изменились во время загрузки. Повторите запрос.',
                )
              }
              resolve(value as T)
            } catch (error) {
              reject(error)
            }
          }
        },
        (error) => {
          if (finish()) {
            reject(error)
          }
        },
      )
    })
  }

  async open(folder: string, signal: AbortSignal) {
    const scope = authStore.cacheScope()
    try {
      await this.restore(scope)
    } catch (error) {
      console.error('Ошибка локального кэша истории цен', error)
      if (error instanceof CorruptCacheError) {
        throw error
      }
      throw new Error(
        'Не удалось открыть локальный кэш истории цен. Проверьте доступность и свободное место IndexedDB.',
      )
    }
    this.assertScope(scope)
    if (signal.aborted) {
      throw abortError()
    }
    const obsolete = this.client.getQueryCache().findAll({
      predicate: (query) =>
        query.queryKey[0] === 'price-history' &&
        query.queryKey[1] === scope &&
        !this.isCurrent(query.queryKey, scope),
    })
    if (obsolete.length) {
      obsolete.forEach((query) => this.client.getQueryCache().remove(query))
      this.markChanged(scope)
    }
    const base = [
      'price-history',
      scope,
      folder,
      version(scope, folder, 'folder'),
    ]
    return {
      list: <T>(loader: Loader<T>) =>
        this.fetch(
          scope,
          [...base, 'list', version(scope, folder, 'list')],
          signal,
          loader,
        ),
      file: <T>(id: string, loader: Loader<T>) =>
        this.fetch(
          scope,
          [...base, 'file', id, version(scope, folder, 'file', id)],
          signal,
          loader,
        ),
      save: () => this.persist(scope),
    }
  }

  async invalidate(folder: string, kind: 'folder' | 'list' | 'file', id = '') {
    const scope = authStore.cacheScope()
    changeVersion(scope, folder, kind, id)
    this.markChanged(scope)
    this.client.removeQueries({
      predicate: (query) =>
        query.queryKey[0] === 'price-history' &&
        query.queryKey[1] === scope &&
        query.queryKey[2] === folder &&
        !this.isCurrent(query.queryKey, scope),
    })
    if (this.restores.has(scope)) {
      await this.restores.get(scope)
      await this.persist(scope)
    }
  }

  clearScope(scope: string) {
    this.client.removeQueries({
      predicate: (query) =>
        query.queryKey[0] === 'price-history' && query.queryKey[1] === scope,
    })
    this.restores.delete(scope)
    this.revisions.delete(scope)
    this.savedRevisions.delete(scope)
    return this.enqueue(scope, async () => {
      await makePersister(scope).removeClient()
    })
  }
}

const cache = new PriceHistoryCache()

const clearScope = (scope: unknown) => {
  if (typeof scope === 'string' && scope) {
    void cache
      .clearScope(scope)
      .catch((error) =>
        console.error('Не удалось очистить кэш предыдущей авторизации', error),
      )
  }
}

window.addEventListener('price-history-auth-changed', (event) => {
  clearScope((event as CustomEvent<unknown>).detail)
})
window.addEventListener('storage', (event) => {
  if (event.key === 'auth-token' && event.oldValue?.startsWith('{')) {
    try {
      const previous: unknown = JSON.parse(event.oldValue)
      if (
        previous &&
        typeof previous === 'object' &&
        'cacheScope' in previous
      ) {
        clearScope(previous.cacheScope)
      }
    } catch (error) {
      console.error('Не удалось определить прежнюю область кэша', error)
    }
  }
})

export const openPriceHistoryCache = (folder: string, signal: AbortSignal) =>
  cache.open(folder, signal)
export const invalidateBackupList = (folder: string) =>
  cache.invalidate(folder, 'list')
export const invalidateBackupFile = (folder: string, id: string) =>
  cache.invalidate(folder, 'file', id)
export const invalidatePriceHistory = (folder: string) =>
  cache.invalidate(folder, 'folder')
