import { IDBPDatabase } from 'idb'
import { initialConfigState } from '../../constansts'
import { BackupFile, ParserConfig } from '../../models/types'
import {
  AppDatabase,
  CATEGORIES_STORE_NAME,
  EXCEL_STORE_NAME,
  PRODUCTS_STORE_NAME,
} from '../../services/indexedDb-service'
import { userConfigService } from '../../services/localStorage-service'
import { notifyProductDbChanged } from '../../services/product-db-events'
import { createDbBackupFile } from '../../utils'
import { isValidExcelColumns } from '../../utils/excel-config'

const isValidBackup = (value: unknown): value is BackupFile => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const backup = value as {
    categories?: unknown
    products?: unknown
    excel?: unknown
    parserConfig?: unknown
  }
  const hasUniqueIds = (records: unknown): boolean => {
    if (!Array.isArray(records)) {
      return false
    }
    const ids = new Set<string>()
    for (const record of records) {
      if (
        !record ||
        typeof record !== 'object' ||
        typeof record.id !== 'string' ||
        ids.has(record.id)
      ) {
        return false
      }
      ids.add(record.id)
    }
    return true
  }

  const validExcel =
    backup.excel === undefined ||
    (Array.isArray(backup.excel) &&
      backup.excel.length <= 1 &&
      backup.excel.every(
        (config) =>
          config &&
          typeof config === 'object' &&
          config.id === 'config' &&
          isValidExcelColumns(config.columns),
      ))
  const validParserConfig = (config: unknown): config is ParserConfig => {
    if (!config || typeof config !== 'object') {
      return false
    }
    const { parserConcurrency, requestIntervalMin, requestIntervalMax } =
      config as ParserConfig
    return (
      Number.isInteger(parserConcurrency) &&
      parserConcurrency >= 1 &&
      Number.isInteger(requestIntervalMin) &&
      requestIntervalMin >= 0 &&
      Number.isInteger(requestIntervalMax) &&
      requestIntervalMax >= requestIntervalMin
    )
  }
  return (
    hasUniqueIds(backup.categories) &&
    hasUniqueIds(backup.products) &&
    validExcel &&
    (backup.parserConfig === undefined ||
      validParserConfig(backup.parserConfig))
  )
}

export const useDbBackup = (db: IDBPDatabase<AppDatabase>) => {
  const createBackupFile = async () => {
    const tx = db.transaction(
      [PRODUCTS_STORE_NAME, CATEGORIES_STORE_NAME, EXCEL_STORE_NAME],
      'readonly',
    )
    const [products, categories, excel] = await Promise.all([
      tx.objectStore(PRODUCTS_STORE_NAME).getAll(),
      tx.objectStore(CATEGORIES_STORE_NAME).getAll(),
      tx.objectStore(EXCEL_STORE_NAME).getAll(),
      tx.done,
    ])
    if (
      excel.some(
        (config) =>
          config.id !== 'config' || !isValidExcelColumns(config.columns),
      ) ||
      excel.length > 1
    ) {
      throw new Error('Некорректная конфигурация Excel')
    }
    const config = userConfigService.obtain() || initialConfigState
    return createDbBackupFile(products, categories, excel, {
      parserConcurrency: config.parserConcurrency,
      requestIntervalMin: config.requestIntervalMin,
      requestIntervalMax: config.requestIntervalMax,
    })
  }

  const restoreFromBackup = async (backup: unknown) => {
    const data: unknown =
      typeof backup === 'string' ? JSON.parse(backup) : backup
    if (!isValidBackup(data)) {
      throw new Error('Некорректный резервный файл')
    }

    const tx = db.transaction(
      [PRODUCTS_STORE_NAME, CATEGORIES_STORE_NAME, EXCEL_STORE_NAME],
      'readwrite',
    )
    const requests: Promise<unknown>[] = [tx.done]
    try {
      const categories = tx.objectStore(CATEGORIES_STORE_NAME)
      const products = tx.objectStore(PRODUCTS_STORE_NAME)
      const excel = tx.objectStore(EXCEL_STORE_NAME)
      requests.push(categories.clear())
      requests.push(products.clear())
      for (const category of data.categories) {
        requests.push(categories.add(category))
      }
      for (const product of data.products) {
        requests.push(products.add(product))
      }
      if (data.excel !== undefined) {
        requests.push(excel.clear())
        for (const config of data.excel) {
          requests.push(excel.add(config))
        }
      }
    } catch (error) {
      tx.abort()
      await Promise.allSettled(requests)
      throw error
    }
    await Promise.all(requests)
    if (data.parserConfig) {
      const currentConfig = userConfigService.obtain() || initialConfigState
      userConfigService.store({ ...currentConfig, ...data.parserConfig })
    }
    notifyProductDbChanged()
  }

  return {
    createBackupFile,
    restoreFromBackup,
  }
}
