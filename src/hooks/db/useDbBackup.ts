import { IDBPDatabase } from 'idb'
import { BackupFile } from '../../models/types'
import { AppDatabase } from '../../services/indexedDb-service'
import { createDbBackupFile } from '../../utils'
import { useCategoryDBStore } from './useCategoryDBStore'
import { useProductDBStore } from './useProductDBStore'

export const useDbBackup = (db: IDBPDatabase<AppDatabase>) => {
  const { getAllCategories, addCategory, clearCategoriesStore } =
    useCategoryDBStore(db)
  const { getAllProducts, addProduct, clearProductsStore } =
    useProductDBStore(db)
  const createBackupFile = async () => {
    const products = await getAllProducts()
    const categories = await getAllCategories()
    return createDbBackupFile(products, categories)
  }
  const restoreFromBackup = async (backup: string) => {
    const { products, categories } = JSON.parse(backup) as BackupFile

    if (categories && products) {
      await clearProductsStore()
      await clearCategoriesStore()
    }

    for (const category of categories) {
      await addCategory(category)
    }

    for (const product of products) {
      await addProduct(product)
    }
  }

  return {
    createBackupFile,
    restoreFromBackup,
  }
}
