import { openDB, DBSchema, IDBPDatabase } from 'idb'
import { Category, ExcelConfig, Product } from '../models/types'

const DB_NAME = 'main'
const DB_VERSION = 2
export const PRODUCTS_STORE_NAME = 'products'
export const CATEGORIES_STORE_NAME = 'categories'
export const EXCEL_STORE_NAME = 'excel'

export const PATH_KEY_PATH = 'path'
export const PARENT_CATEGORY_KEY_PATH = 'parentCategory'

export enum PRODUCTS_STORE_INDEXES {
  PATH_INDEX = 'by_path',
  PARENT_CATEGORY_INDEX = 'by_parent_category',
}

export interface AppDatabase extends DBSchema {
  [PRODUCTS_STORE_NAME]: {
    key: string
    value: Product
    indexes: {
      [PRODUCTS_STORE_INDEXES.PATH_INDEX]: string
      [PRODUCTS_STORE_INDEXES.PARENT_CATEGORY_INDEX]: string
    }
  }
  [CATEGORIES_STORE_NAME]: {
    key: string
    value: Category
  }
  [EXCEL_STORE_NAME]: {
    key: string
    value: ExcelConfig
  }
}

// Храним подключение в переменной‑скрипте
let _db: IDBPDatabase<AppDatabase> | null = null

export async function getDb(): Promise<IDBPDatabase<AppDatabase>> {
  if (_db) {
    return _db
  } else {
    _db = await openDB<AppDatabase>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(PRODUCTS_STORE_NAME)) {
          const productsStore = db.createObjectStore(PRODUCTS_STORE_NAME, {
            keyPath: 'id',
            autoIncrement: false,
          })
          productsStore.createIndex(
            PRODUCTS_STORE_INDEXES.PATH_INDEX,
            PATH_KEY_PATH,
            { unique: false },
          )
          productsStore.createIndex(
            PRODUCTS_STORE_INDEXES.PARENT_CATEGORY_INDEX,
            PARENT_CATEGORY_KEY_PATH,
            { unique: false },
          )
        }

        if (!db.objectStoreNames.contains(CATEGORIES_STORE_NAME)) {
          db.createObjectStore(CATEGORIES_STORE_NAME, {
            keyPath: 'id',
            autoIncrement: false,
          })
        }

        if (!db.objectStoreNames.contains(EXCEL_STORE_NAME)) {
          db.createObjectStore(EXCEL_STORE_NAME, { keyPath: 'id' })
        }
      },
    })
  }

  return _db
}
