import { readDeletionDates } from '../utils/product-lifecycle'
import {
  DriveBackupFile,
  getDriveFileById,
  listBackupFilesInFolder,
} from './api/google-drive-service'
import { openPriceHistoryCache } from './price-history-cache'

export type PriceHistoryPoint = {
  fileId: string
  date: string
  rubPrice: number
  exchangeRate: number | null
  event?: 'deletion'
}

export type PriceHistoryIssue = {
  fileName: string
  reason: string
}

export type PriceHistory = {
  points: PriceHistoryPoint[]
  issues: PriceHistoryIssue[]
  fileCount: number
}

export type PriceHistoryPeriod = {
  start: number
  end: number
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const parseBackup = (
  content: unknown,
): Record<string, unknown> & { products: unknown[] } => {
  const backup: unknown =
    typeof content === 'string' ? JSON.parse(content) : content
  if (!isRecord(backup) || !Array.isArray(backup.products)) {
    throw new Error('Некорректный формат резервной копии')
  }
  return { ...backup, products: backup.products }
}

const getPoint = (
  file: DriveBackupFile,
  content: unknown,
  productId: string,
): {
  point: PriceHistoryPoint
  deletionPoints: PriceHistoryPoint[]
  issues: string[]
} | null => {
  const backup = parseBackup(content)
  const product = backup.products.find(
    (item: unknown) => isRecord(item) && item.id === productId,
  )
  if (!product) {
    return null
  }
  if (!isRecord(product)) {
    throw new Error('Некорректные данные товара')
  }
  if (product.deleted !== undefined && typeof product.deleted !== 'boolean') {
    throw new Error('Некорректный статус товара')
  }
  let rubPrice = 0
  if (!product.deleted) {
    if (typeof product.price !== 'string') {
      throw new Error('Отсутствует цена товара')
    }
    const digits = product.price.replace(/\D/g, '')
    if (!digits || !Number.isSafeInteger(Number(digits))) {
      throw new Error('Некорректная цена товара')
    }
    rubPrice = Number(digits)
  }
  const rate = backup.exchangeRate
  if (
    rate !== undefined &&
    (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0)
  ) {
    throw new Error('Некорректный курс валют')
  }
  const point: PriceHistoryPoint = {
    fileId: file.id,
    date: file.createdTime,
    rubPrice,
    exchangeRate: rate === undefined ? null : rate,
  }
  const { dates, errors } = readDeletionDates(product)
  return {
    point,
    deletionPoints: dates.map((date, index) => ({
      fileId: `${file.id}:deletion:${index}`,
      date,
      rubPrice: 0,
      exchangeRate: null,
      event: 'deletion',
    })),
    issues: errors,
  }
}

export const loadPriceHistory = async (
  folderId: string,
  productId: string,
  signal: AbortSignal,
  onProgress?: (completed: number, total: number) => void,
  period?: PriceHistoryPeriod,
): Promise<PriceHistory> => {
  const cache = await openPriceHistoryCache(folderId, signal)
  const files = await cache.list((querySignal) =>
    listBackupFilesInFolder(folderId, querySignal),
  )
  const points: PriceHistoryPoint[] = []
  const issues: PriceHistoryIssue[] = []
  let nextIndex = 0
  let completed = 0
  if (!signal.aborted) {
    onProgress?.(0, files.length)
  }

  const worker = async () => {
    while (!signal.aborted && nextIndex < files.length) {
      const file = files[nextIndex++]
      try {
        const content = await cache.file(file.id, async (querySignal) =>
          parseBackup(await getDriveFileById(file.id, querySignal)),
        )
        if (signal.aborted) {
          return
        }
        const result = getPoint(file, content, productId)
        if (result) {
          points.push(result.point)
          points.push(...result.deletionPoints)
          if (result.issues.length) {
            issues.push({
              fileName: file.name,
              reason: result.issues.join('; '),
            })
          }
        }
      } catch (error) {
        if (signal.aborted) {
          return
        }
        console.error(`Ошибка чтения резервной копии ${file.name}`, error)
        issues.push({
          fileName: file.name,
          reason:
            error instanceof Error
              ? error.message
              : 'Не удалось прочитать файл',
        })
      }
      completed += 1
      onProgress?.(completed, files.length)
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(files.length, 4) }, () => worker()),
  )
  if (!signal.aborted) {
    await cache.save()
  }
  points.sort(
    (a, b) =>
      Date.parse(a.date) - Date.parse(b.date) ||
      a.fileId.localeCompare(b.fileId),
  )
  const deletionTimes = new Set<number>()
  const filteredPoints = points.filter((point) => {
    const time = Date.parse(point.date)
    if (point.event === 'deletion') {
      if (deletionTimes.has(time)) {
        return false
      }
      deletionTimes.add(time)
    }
    return !period || (time >= period.start && time <= period.end)
  })
  issues.sort((a, b) => a.fileName.localeCompare(b.fileName))
  return { points: filteredPoints, issues, fileCount: files.length }
}
