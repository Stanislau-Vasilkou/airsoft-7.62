import { PriceBaseline, parseRubPrice } from '../utils/export-risk-validation'
import {
  getDriveFileById,
  listBackupFilesInFolder,
} from './api/google-drive-service'

export const loadExportPriceBaseline = async (
  folderId: string,
  signal: AbortSignal,
): Promise<PriceBaseline | null> => {
  if (!folderId) {
    return null
  }
  const files = await listBackupFilesInFolder(folderId, signal)
  const file = files.sort(
    (a, b) => Date.parse(b.createdTime) - Date.parse(a.createdTime),
  )[0]
  if (!file) {
    return null
  }
  const content = await getDriveFileById(file.id, signal)
  const backup: unknown =
    typeof content === 'string' ? JSON.parse(content) : content
  if (
    !backup ||
    typeof backup !== 'object' ||
    !('products' in backup) ||
    !Array.isArray(backup.products)
  ) {
    throw new Error('Некорректная резервная копия товаров')
  }
  const prices = new Map<string, number>()
  const ids = new Set<string>()
  for (const product of backup.products) {
    if (
      !product ||
      typeof product !== 'object' ||
      typeof product.id !== 'string' ||
      ids.has(product.id)
    ) {
      throw new Error('Некорректные идентификаторы в резервной копии')
    }
    ids.add(product.id)
    if (!product.deleted && typeof product.price === 'string') {
      const price = parseRubPrice(product.price)
      if (price !== null) {
        prices.set(product.id, price)
      }
    }
  }
  return { prices, date: file.createdTime }
}
