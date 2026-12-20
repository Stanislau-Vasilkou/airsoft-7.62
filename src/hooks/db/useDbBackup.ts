import { IDBPDatabase } from 'idb'
import { initialConfigState } from '../../constansts'
import {
  AppDatabase,
  CATEGORIES_STORE_NAME,
  EXCEL_STORE_NAME,
  PRODUCTS_STORE_NAME,
} from '../../services/indexedDb-service'
import { userConfigService } from '../../services/localStorage-service'
import { notifyProductDbChanged } from '../../services/product-db-events'
import { createDbBackupFile } from '../../utils'
import { isValidBackup } from '../../utils/backup-validation'
import { isValidExcelColumns } from '../../utils/excel-config'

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
    return createDbBackupFile(
      products,
      categories,
      excel,
      {
        parserConcurrency: config.parserConcurrency,
        requestIntervalMin: config.requestIntervalMin,
        requestIntervalMax: config.requestIntervalMax,
      },
      config.exchangeRate,
      config,
    )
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
    if (data.userConfig) {
      userConfigService.store(data.userConfig)
    } else if (data.parserConfig) {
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
