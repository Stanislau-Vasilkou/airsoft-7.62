import { Result, Spin } from 'antd'
import { IDBPDatabase } from 'idb'
import { FC, createContext, PropsWithChildren } from 'react'
import { useIndexedDB } from '../hooks/db/useIndexedDB'
import { AppDatabase } from '../services/indexedDb-service'

export const IndexedDbContext = createContext<IDBPDatabase<AppDatabase>>(
  null as unknown as IDBPDatabase<AppDatabase>,
)

export const IndexedDbProvider: FC<PropsWithChildren> = ({ children }) => {
  const { db, error, loading } = useIndexedDB()

  if (!db && loading) {
    return <Spin />
  }

  if (error) {
    return <Result status="error" title="Ошибка подключения базы данных" />
  }

  return (
    db && (
      <IndexedDbContext.Provider value={db}>
        {children}
      </IndexedDbContext.Provider>
    )
  )
}
